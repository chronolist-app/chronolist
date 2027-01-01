"""Behavior checks for isolated development environments (standard library only)."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / 'worktree-dev.py'
spec = importlib.util.spec_from_file_location('worktree_dev', SCRIPT)
dev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dev)


class ConfigurationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / 'checkout with spaces'
        self.root.mkdir()

    def test_identity_is_stable_and_canonical(self):
        self.assertEqual(dev.settings(self.root), dev.settings(self.root / '..' / self.root.name))
        a = dev.settings(self.root, 0)
        self.assertEqual(a['CHRONOLIST_FRONTEND_PORT'], '20000')
        self.assertEqual(a['CHRONOLIST_BACKEND_PORT'], '20001')
        host = a['COMPOSE_PROJECT_NAME'] + '.localhost'
        self.assertEqual(a['CHRONOLIST_FRONTEND_ORIGIN'], 'http://' + host + ':20000')
        self.assertEqual(a['CHRONOLIST_API_BASE_URL'], 'http://' + host + ':20001')
        self.assertEqual(a['CHRONOLIST_BIND_ADDRESS'], '127.0.0.1')

    def test_same_basename_in_different_paths_is_separated(self):
        a = dev.settings(self.root)
        other = self.root / 'elsewhere' / self.root.name
        other.mkdir(parents=True)
        b = dev.settings(other)
        self.assertNotEqual(a['COMPOSE_PROJECT_NAME'], b['COMPOSE_PROJECT_NAME'])
        self.assertNotEqual(a['CHRONOLIST_FRONTEND_ORIGIN'], b['CHRONOLIST_FRONTEND_ORIGIN'])

    def test_slot_bounds(self):
        for slot in [-1, 10000]:
            with self.subTest(slot=slot), self.assertRaises(ValueError):
                dev.settings(self.root, slot)
        a = dev.settings(self.root, 9999)
        self.assertEqual(a['CHRONOLIST_BACKEND_PORT'], '39999')
        self.assertEqual(a['CHRONOLIST_KEYCLOAK_PORT'], '49999')
        self.assertEqual(dev.settings(self.root, 0)['CHRONOLIST_KEYCLOAK_PORT'], '40000')

    def test_legacy_generated_env_is_completed_without_rewriting(self):
        expected = dev.settings(self.root, 12)
        original = dev.MARKER + '\n' + ''.join(
            f'{key}={value}\n' for key, value in expected.items()
            if not key.startswith('CHRONOLIST_KEYCLOAK_'))
        (self.root / '.env').write_text(original)
        self.assertEqual(dev.load_settings(self.root), expected)
        self.assertEqual(dev.initialize(self.root, 12), expected)
        self.assertEqual((self.root / '.env').read_text(), original)

    def test_init_is_idempotent_and_preserves_explicit_slot(self):
        first = dev.initialize(self.root, 12)
        contents = (self.root / '.env').read_bytes()
        self.assertEqual(dev.initialize(self.root), first)
        self.assertEqual(dev.load_settings(self.root), first)
        self.assertEqual((self.root / '.env').read_bytes(), contents)
        with self.assertRaises(ValueError):
            dev.initialize(self.root, 13)
        self.assertEqual((self.root / '.env').read_bytes(), contents)

    def test_existing_unmanaged_env_is_never_overwritten(self):
        env = self.root / '.env'
        env.write_text('PRIVATE_KEY=keep-me\n')
        with self.assertRaises(ValueError):
            dev.initialize(self.root)
        self.assertEqual(env.read_text(), 'PRIVATE_KEY=keep-me\n')

    def test_copied_config_cannot_operate_another_project(self):
        dev.initialize(self.root)
        other = self.root / 'other'
        other.mkdir()
        shutil.copyfile(self.root / '.env', other / '.env')
        with self.assertRaises(ValueError):
            dev.load_settings(other)

    def test_edited_or_extended_config_is_rejected(self):
        config = dev.initialize(self.root)
        env = self.root / '.env'
        original = env.read_text()
        for contents in [original.replace(config['COMPOSE_PROJECT_NAME'], 'victim'),
                         original + 'COMPOSE_FILE=elsewhere.yaml\n',
                         original + 'CHRONOLIST_SLOT=5\n']:
            with self.subTest(contents=contents):
                env.write_text(contents)
                with self.assertRaises(ValueError):
                    dev.load_settings(self.root)

    def test_symlink_env_is_not_followed(self):
        target = self.root / 'target'
        target.write_text('PRIVATE_KEY=untouched\n')
        try:
            (self.root / '.env').symlink_to(target)
        except OSError:
            self.skipTest('symlink creation unavailable')
        with self.assertRaises(ValueError):
            dev.initialize(self.root)
        self.assertEqual(target.read_text(), 'PRIVATE_KEY=untouched\n')


class LifecycleTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.config = dev.initialize(self.root, 31)

    def test_hostile_environment_cannot_redirect_compose(self):
        with patch.dict(os.environ, {'COMPOSE_PROJECT_NAME': 'victim',
                                     'COMPOSE_FILE': '/tmp/victim.yaml',
                                     'COMPOSE_ENV_FILES': '/tmp/victim.env',
                                     'COMPOSE_PROFILES': 'migration',
                                     'CHRONOLIST_BACKEND_PORT': '8080',
                                     'CHRONOLIST_OTHER': 'bad', 'PATH': '/bin'}):
            env = dev.compose_environment(self.config)
        self.assertEqual(env['COMPOSE_PROJECT_NAME'], self.config['COMPOSE_PROJECT_NAME'])
        self.assertNotIn('COMPOSE_FILE', env)
        self.assertNotIn('COMPOSE_ENV_FILES', env)
        self.assertNotIn('COMPOSE_PROFILES', env)
        self.assertNotIn('CHRONOLIST_OTHER', env)
        self.assertEqual(env['CHRONOLIST_BACKEND_PORT'], '20063')
        self.assertEqual(env['PATH'], '/bin')

    def test_lifecycle_is_pinned_to_own_file_and_project(self):
        for action, tail in [('destroy', ['--profile', '*', 'down', '--remove-orphans', '--volumes']),
                             ('keycloak-up', ['up', '-d', 'keycloak']),
                             ('keycloak-stop', ['stop', 'keycloak']),
                             ('down', ['--profile', '*', 'down', '--remove-orphans']),
                             ('stop', ['stop', 'backend', 'frontend']),
                             ('restart', ['restart', 'backend', 'frontend']),
                             ('status', ['ps', '--all']), ('logs', ['logs', '--tail', '100', 'backend', 'frontend'])]:
            with self.subTest(action=action), patch.object(dev.subprocess, 'run') as run:
                with contextlib.redirect_stdout(io.StringIO()):
                    dev.run_action(self.root, action)
                cmd = run.call_args.args[0]
                self.assertEqual(cmd, ['docker', 'compose', '--project-directory', str(self.root),
                                       '--env-file', str(self.root / '.env'),
                                       '-f', str(self.root / 'compose.yaml'),
                                       '-p', self.config['COMPOSE_PROJECT_NAME'], *tail])
                self.assertTrue(run.call_args.kwargs['check'])
                self.assertEqual(run.call_args.kwargs['cwd'], self.root)
                self.assertEqual(run.call_args.kwargs['env'], dev.compose_environment(self.config))

    def test_invalid_config_fails_before_docker(self):
        (self.root / '.env').write_text('COMPOSE_PROJECT_NAME=victim\n')
        with patch.object(dev.subprocess, 'run') as run:
            with self.assertRaises(ValueError):
                dev.run_action(self.root, 'destroy')
            run.assert_not_called()

    def test_occupied_port_is_reported_without_starting_or_stopping(self):
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            listener.listen()
            port = listener.getsockname()[1]
            with self.assertRaisesRegex(ValueError, str(port)):
                dev.check_ports({'CHRONOLIST_FRONTEND_PORT': str(port),
                                 'CHRONOLIST_BACKEND_PORT': '20001'}, set())

    @unittest.skipIf(os.name == 'nt', 'Unix TIME_WAIT reuse behavior')
    def test_closed_connection_does_not_block_immediate_restart(self):
        # The server closes first, leaving TIME_WAIT even after its listener exits.
        with socket.socket() as listener, socket.socket() as client:
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            listener.bind(('127.0.0.1', 0))
            port = listener.getsockname()[1]
            listener.listen()
            client.connect(('127.0.0.1', port))
            connection, _ = listener.accept()
            connection.close()
            self.assertEqual(client.recv(1), b'')
        # Docker can immediately rebind this port; our preflight must agree.
        with socket.socket() as replacement:
            replacement.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            replacement.bind(('127.0.0.1', port))
        dev.check_ports({'CHRONOLIST_FRONTEND_PORT': str(port),
                         'CHRONOLIST_BACKEND_PORT': str(port)}, set())

    def test_own_running_ports_do_not_block_repeated_up(self):
        publisher = {'URL': '127.0.0.1', 'TargetPort': 5173, 'PublishedPort': 20062, 'Protocol': 'tcp'}
        response = json.dumps({'Service': 'frontend', 'State': 'running', 'Publishers': [publisher]})
        with patch.object(dev.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, response)):
            self.assertEqual(dev.running_ports(self.root, self.config), {20062})
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            port = listener.getsockname()[1]
            dev.check_ports({'CHRONOLIST_FRONTEND_PORT': str(port),
                             'CHRONOLIST_BACKEND_PORT': str(port)}, {port})

    def test_up_checks_ports_before_building(self):
        with patch.object(dev, 'running_ports', return_value=set()), \
             patch.object(dev, 'check_ports', side_effect=ValueError('occupied')), \
             patch.object(dev.subprocess, 'run') as run:
            with self.assertRaisesRegex(ValueError, 'occupied'):
                dev.run_action(self.root, 'up')
            run.assert_not_called()


@unittest.skipUnless(shutil.which('docker'), 'Docker Compose CLI is required for config tests')
class ComposeConfigurationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)

    def checkout(self, parent):
        root = self.base / parent / 'chronolist'
        root.mkdir(parents=True)
        shutil.copyfile(SCRIPT.parent.parent / 'compose.yaml', root / 'compose.yaml')
        return root

    def render(self, root, config=None, identity=False):
        env = {k: v for k, v in os.environ.items()
               if not k.upper().startswith(('COMPOSE_', 'CHRONOLIST_'))}
        if config:
            env.update(config)
        result = subprocess.run(['docker', 'compose', '--project-directory', str(root),
                                 '-f', str(root / 'compose.yaml'),
                                 *(['--profile', 'identity'] if identity else []), 'config', '--format', 'json'],
                                cwd=root, env=env, capture_output=True, text=True, check=True)
        return json.loads(result.stdout)

    def test_default_compose_keeps_original_ports_and_urls(self):
        model = self.render(self.checkout('default'))
        fe, be = model['services']['frontend'], model['services']['backend']
        self.assertEqual(fe['ports'][0]['published'], '5173')
        self.assertEqual(be['ports'][0]['published'], '8080')
        # The bind-mounted Git checkout can have a non-executable gradlew.
        self.assertEqual(be['command'], ['sh', './gradlew', 'bootRun'])
        self.assertEqual(fe['environment']['VITE_API_BASE_URL'], 'http://localhost:8080')
        self.assertEqual(be['environment'].get('FRONTEND_ORIGIN', 'http://localhost:5173'),
                         'http://localhost:5173')

    def test_two_worktrees_have_distinct_resources_and_matching_urls(self):
        models = []
        for parent, slot in [('a', 0), ('b', 1)]:
            root = self.checkout(parent)
            config = dev.initialize(root, slot)
            # No explicit -p: exercises .env project selection as used by Dev Containers.
            model = self.render(root, identity=True)
            models.append(model)
            self.assertEqual(model['name'], config['COMPOSE_PROJECT_NAME'])
            kc = model['services']['keycloak']
            self.assertEqual(kc['ports'][0]['published'], str(40000 + slot))
            self.assertEqual(kc['ports'][0]['host_ip'], '127.0.0.1')
            self.assertEqual(kc['environment']['KC_HOSTNAME'], config['CHRONOLIST_KEYCLOAK_BASE_URL'])
            self.assertEqual(kc['environment']['CHRONOLIST_KEYCLOAK_REDIRECT_URI'],
                             config['CHRONOLIST_API_BASE_URL'] + '/login/oauth2/code/keycloak')
            fe, be = model['services']['frontend'], model['services']['backend']
            self.assertEqual(fe['ports'][0]['published'], str(20000 + 2 * slot))
            self.assertEqual(be['ports'][0]['published'], str(20001 + 2 * slot))
            self.assertEqual(fe['ports'][0]['host_ip'], '127.0.0.1')
            self.assertEqual(be['ports'][0]['host_ip'], '127.0.0.1')
            self.assertEqual(fe['environment']['VITE_API_BASE_URL'], config['CHRONOLIST_API_BASE_URL'])
            self.assertEqual(be['environment']['FRONTEND_ORIGIN'], config['CHRONOLIST_FRONTEND_ORIGIN'])
            self.assertEqual(be['environment']['SPRING_PROFILES_ACTIVE'], 'dev')
            self.assertEqual(next(v['source'] for v in be['volumes'] if v['type'] == 'bind'),
                             str(root / 'backend'))
            self.assertEqual(next(v['source'] for v in model['services']['devcontainer']['volumes']
                                  if v['type'] == 'bind'), str(root))
        for kind in ['volumes', 'networks']:
            names = [{v['name'] for v in model[kind].values()} for model in models]
            self.assertFalse(names[0] & names[1], kind)
        self.assertEqual(len(models[0]['volumes']), 5)

    def test_keycloak_custom_port_and_redirect(self):
        root = self.checkout('custom')
        model = self.render(root, {'CHRONOLIST_KEYCLOAK_PORT': '8280',
                                  'CHRONOLIST_API_BASE_URL': 'http://api.localhost:8081'}, identity=True)
        env = model['services']['keycloak']['environment']
        self.assertEqual(env['KC_HOSTNAME'], 'http://localhost:8280')
        self.assertEqual(env['CHRONOLIST_KEYCLOAK_REDIRECT_URI'], 'http://api.localhost:8081/login/oauth2/code/keycloak')
        model = self.render(root, {'CHRONOLIST_KEYCLOAK_BASE_URL': 'http://identity.localhost:8280',
                                  'CHRONOLIST_KEYCLOAK_REDIRECT_URI': 'https://example.test/callback'}, identity=True)
        self.assertEqual(model['services']['keycloak']['environment']['CHRONOLIST_KEYCLOAK_REDIRECT_URI'], 'https://example.test/callback')

    def test_documented_worktree_launch_rejects_hostile_shell(self):
        root = self.checkout('hostile')
        config = dev.initialize(root, 1)
        actual_run = subprocess.run
        models = []

        def render_instead_of_start(command, **kwargs):
            self.assertEqual(command[-3:], ['up', '-d', 'keycloak'])
            result = actual_run(command[:-3] + ['--profile', 'identity', 'config', '--format', 'json'],
                                **kwargs, capture_output=True, text=True)
            models.append(json.loads(result.stdout))
            return result

        hostile = {'COMPOSE_PROJECT_NAME': 'victim', 'COMPOSE_FILE': 'missing.yaml',
                   'COMPOSE_PROFILES': 'migration', 'CHRONOLIST_KEYCLOAK_PORT': '8180',
                   'CHRONOLIST_KEYCLOAK_BASE_URL': 'http://wrong:8180',
                   'CHRONOLIST_KEYCLOAK_REDIRECT_URI': 'http://wrong/callback'}
        with patch.dict(os.environ, hostile), patch.object(dev.subprocess, 'run', side_effect=render_instead_of_start):
            with contextlib.redirect_stdout(io.StringIO()):
                dev.run_action(root, 'keycloak-up')
            keycloak_spec = importlib.util.spec_from_file_location('keycloak_launch_test', SCRIPT.with_name('keycloak-dev.py'))
            keycloak = importlib.util.module_from_spec(keycloak_spec)
            keycloak_spec.loader.exec_module(keycloak)
            direct = keycloak.environment(root)
        self.assertEqual(models[0]['name'], config['COMPOSE_PROJECT_NAME'])
        kc = models[0]['services']['keycloak']
        self.assertEqual(kc['ports'][0]['published'], config['CHRONOLIST_KEYCLOAK_PORT'])
        self.assertEqual(kc['environment']['KC_HOSTNAME'], config['CHRONOLIST_KEYCLOAK_BASE_URL'])
        self.assertEqual(kc['environment']['CHRONOLIST_KEYCLOAK_REDIRECT_URI'], config['CHRONOLIST_KEYCLOAK_REDIRECT_URI'])
        self.assertEqual(kc['ports'][0]['published'], direct['KC_HTTP_PORT'])
        self.assertEqual(kc['environment']['KC_HOSTNAME'], direct['KC_HOSTNAME'])
        self.assertEqual(kc['environment']['CHRONOLIST_KEYCLOAK_REDIRECT_URI'], direct['CHRONOLIST_KEYCLOAK_REDIRECT_URI'])


if __name__ == '__main__':
    unittest.main()
