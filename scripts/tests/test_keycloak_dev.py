"""配布物の検証と起動境界をネットワークなしで確認する。"""
import hashlib
import importlib.util
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile
import subprocess

spec = importlib.util.spec_from_file_location('keycloak_dev', Path(__file__).resolve().parents[1] / 'keycloak-dev.py')
dev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dev)


class KeycloakTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / 'compose.yaml').write_text('services:\n  keycloak:\n    image: quay.io/keycloak/keycloak:26.8.4\n  backend:\n    image: other:latest\n')

    def test_fixed_service_version(self):
        self.assertEqual(dev.version(self.root), '26.8.4')
        for tag in ('latest', '', '26'):
            (self.root / 'compose.yaml').write_text(f'services:\n  keycloak:\n    image: quay.io/keycloak/keycloak:{tag}\n')
            with self.assertRaises(ValueError):
                dev.version(self.root)

    def test_java25_only(self):
        for release in ('25.0.1', '25'):
            with patch.object(dev.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, '', f'openjdk version "{release}"')):
                dev.check_java({})
        with patch.object(dev.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, '', 'openjdk version "21.0.1"')):
            with self.assertRaises(ValueError):
                dev.check_java({})

    def test_java_home_is_the_checked_and_launched_java(self):
        env = {'JAVA_HOME': str(self.root / 'jdk21'), 'PATH': str(self.root / 'jdk25/bin')}
        with patch.object(dev.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, '', 'openjdk version "21.0.1"')) as run:
            with self.assertRaises(ValueError):
                dev.check_java(env)
            self.assertEqual(run.call_args.args[0][0], str((self.root / 'jdk21/bin' / ('java.exe' if dev.os.name == 'nt' else 'java')).resolve()))
        with patch.object(dev.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, '', 'openjdk version "25"')):
            dev.check_java(env)
            self.assertEqual(Path(env['JAVA']).parent.parent, Path(env['JAVA_HOME']))

    def test_corrupt_archive_and_checksum(self):
        path = self.root / 'test.zip'
        path.write_bytes(b'broken')
        self.assertFalse(dev.valid_archive(path, hashlib.sha1(b'broken').hexdigest(), '26.8.4'))
        with zipfile.ZipFile(path, 'w') as archive:
            archive.writestr('keycloak-26.8.4/bin/kc.sh', '')
            archive.writestr('keycloak-26.8.4/bin/kc.bat', '')
        self.assertTrue(dev.valid_archive(path, hashlib.sha1(path.read_bytes()).hexdigest(), '26.8.4'))
        self.assertFalse(dev.valid_archive(path, '0' * 40, '26.8.4'))

    def test_os_commands(self):
        self.assertEqual(dev.command(self.root, False), ['sh', str(self.root / 'bin/kc.sh'), 'start-dev', '--import-realm'])
        self.assertEqual(dev.command(self.root, True)[-3:], [str(self.root / 'bin/kc.bat'), 'start-dev', '--import-realm'])

    def test_lock_fails_before_download(self):
        cache = self.root / 'cache'
        with dev.lock(cache / '26.8.4.lock'), patch.object(dev.urllib.request, 'urlopen') as network:
            with self.assertRaises(ValueError):
                dev.distribution(self.root, '26.8.4', cache)
            network.assert_not_called()
        self.assertFalse((cache / '26.8.4.lock').exists())

    def test_cache_reuse_and_incomplete_extraction(self):
        cache = self.root / 'cache'
        cache.mkdir()
        archive_path = cache / 'keycloak-26.8.4.zip'
        with zipfile.ZipFile(archive_path, 'w') as archive:
            for name in ('bin/kc.sh', 'bin/kc.bat', 'lib/quarkus/a.jar'):
                archive.writestr('keycloak-26.8.4/' + name, 'test')
        checksum = hashlib.sha1(archive_path.read_bytes()).hexdigest()
        with patch.object(dev.urllib.request, 'urlopen', side_effect=lambda *a, **k: io.BytesIO(checksum.encode())), patch.object(dev, 'download') as download:
            home = dev.distribution(self.root, '26.8.4', cache)
            (home / 'data').mkdir()
            witness = home / 'data/witness'
            witness.write_text('kept')
            self.assertEqual(dev.distribution(self.root, '26.8.4', cache), home)
            self.assertTrue(witness.exists())
            (home / 'bin/kc.bat').unlink()
            dev.distribution(self.root, '26.8.4', cache)
            self.assertTrue((home / 'bin/kc.bat').exists())
            (home / 'lib/quarkus/a.jar').unlink()
            dev.distribution(self.root, '26.8.4', cache)
            self.assertTrue((home / 'lib/quarkus/a.jar').is_file())
            download.assert_not_called()

    def test_environment_precedence(self):
        (self.root / '.env').write_text('CHRONOLIST_KEYCLOAK_PORT=8280\nCHRONOLIST_KEYCLOAK_BASE_URL=http://test:8280\n')
        with patch.dict(dev.os.environ, {'CHRONOLIST_KEYCLOAK_PORT': '8380'}, clear=True):
            env = dev.environment(self.root)
            self.assertEqual(env['KC_HTTP_PORT'], '8380')
            self.assertEqual(env['KC_HOSTNAME'], 'http://test:8280')
            self.assertEqual(env['KC_DB'], 'dev-mem')
            dev.os.environ['CHRONOLIST_KEYCLOAK_PORT'] = ''
            self.assertEqual(dev.environment(self.root)['KC_HTTP_PORT'], '8180')
            dev.os.environ['CHRONOLIST_KEYCLOAK_PORT'] = '65536'
            with self.assertRaises(ValueError):
                dev.environment(self.root)

    def test_port_and_api_defaults_match_compose(self):
        with patch.dict(dev.os.environ, {'CHRONOLIST_KEYCLOAK_PORT': '8280',
                                        'CHRONOLIST_API_BASE_URL': 'http://api.localhost:8081'}, clear=True):
            env = dev.environment(self.root)
        self.assertEqual(env['KC_HOSTNAME'], 'http://localhost:8280')
        self.assertEqual(env['CHRONOLIST_KEYCLOAK_REDIRECT_URI'], 'http://api.localhost:8081/login/oauth2/code/keycloak')

    def test_empty_settings_match_unset_defaults(self):
        with patch.dict(dev.os.environ, {}, clear=True):
            defaults = dev.environment(self.root)
            (self.root / '.env').write_text(
                'CHRONOLIST_KEYCLOAK_PORT=\nCHRONOLIST_KEYCLOAK_BASE_URL=\n'
                'CHRONOLIST_API_BASE_URL=\nCHRONOLIST_KEYCLOAK_REDIRECT_URI=\n'
                'CHRONOLIST_KEYCLOAK_ADMIN_USERNAME=\nCHRONOLIST_KEYCLOAK_ADMIN_PASSWORD=\n'
                'CHRONOLIST_KEYCLOAK_CLIENT_SECRET=\n')
            self.assertEqual(dev.environment(self.root), defaults)

    def test_managed_settings_match_compose_and_reject_edits(self):
        spec = importlib.util.spec_from_file_location('worktree_dev_test', Path(dev.__file__).with_name('worktree-dev.py'))
        worktree = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(worktree)
        expected = worktree.initialize(self.root, 2)
        for legacy in (False, True):
            if legacy:
                lines = (self.root / '.env').read_text().splitlines()
                (self.root / '.env').write_text('\n'.join(line for line in lines if not line.startswith('CHRONOLIST_KEYCLOAK_')) + '\n')
            with patch.dict(dev.os.environ, {'CHRONOLIST_KEYCLOAK_PORT': '8180', 'COMPOSE_PROJECT_NAME': 'other'}):
                env = dev.environment(self.root)
            self.assertEqual(env['KC_HTTP_PORT'], expected['CHRONOLIST_KEYCLOAK_PORT'])
            self.assertEqual(env['KC_HOSTNAME'], expected['CHRONOLIST_KEYCLOAK_BASE_URL'])
            self.assertEqual(env['CHRONOLIST_KEYCLOAK_REDIRECT_URI'], expected['CHRONOLIST_KEYCLOAK_REDIRECT_URI'])
        path = self.root / '.env'
        original = path.read_text()
        for case, edited in {
            '追加設定': original + 'CHRONOLIST_KEYCLOAK_PORT=8180\n',
            '先頭に空行': '\n' + original,
            'マーカー削除': original.partition('\n')[2],
            'マーカー移動とslot削除': '# comment\n' + original.replace('CHRONOLIST_SLOT=2\n', ''),
        }.items():
            with self.subTest(case=case), self.assertRaises(ValueError):
                path.write_text(edited)
                dev.environment(self.root)

    def test_failed_download_never_extracts(self):
        with patch.object(dev.urllib.request, 'urlopen', side_effect=lambda *a, **k: io.BytesIO(b'0' * 40)), patch.object(dev, 'download', side_effect=lambda url, path: path.write_bytes(b'broken')):
            with self.assertRaises(ValueError):
                dev.distribution(self.root, '26.8.4', self.root / 'cache')
        self.assertFalse((self.root / '.local/keycloak/26.8.4').exists())

    def test_import_is_copied_without_changes_each_start(self):
        home = self.root / 'distribution'
        home.mkdir()
        for relative in ('realm/chronolist-realm.json', 'dev/chronolist-users-0.json'):
            source = self.root / 'keycloak' / relative
            source.parent.mkdir(parents=True, exist_ok=True)
            source.write_bytes(b'{"environment": "${UNCHANGED}"}')
        with patch.object(dev, 'check_java'), patch.object(dev, 'distribution', return_value=home), patch.object(dev.subprocess, 'call', return_value=0) as launch:
            self.assertEqual(dev.start(self.root), 0)
            source = self.root / 'keycloak/dev/chronolist-users-0.json'
            source.write_bytes(b'{"updated": true}')
            self.assertEqual(dev.start(self.root), 0)
            self.assertEqual((home / 'data/import' / source.name).read_bytes(), source.read_bytes())
            self.assertEqual(launch.call_count, 2)


if __name__ == '__main__':
    unittest.main()
