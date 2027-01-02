#!/usr/bin/env python3
"""公式配布物を検証し、worktree専用のKeycloakを起動する。"""
import argparse
from contextlib import contextmanager
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile


def version(root: Path) -> str:
    text = (root / 'compose.yaml').read_text(encoding='utf-8')
    service = re.search(r'^  keycloak:\s*\n(.*?)(?=^  \w|\Z)', text, re.M | re.S)
    match = re.search(r'^    image: quay.io/keycloak/keycloak:(\d+\.\d+\.\d+)\s*$',
                      service[1] if service else '', re.M)
    if not match:
        raise ValueError('compose.yaml の keycloak.image に固定バージョンが必要です。')
    return match[1]


def check_java(env: dict[str, str]) -> None:
    executable_name = 'java.exe' if os.name == 'nt' else 'java'
    configured_home = env.get('JAVA_HOME')
    executable = (Path(configured_home) / 'bin' / executable_name if configured_home
                  else Path(shutil.which('java', path=env.get('PATH')) or executable_name))
    executable = executable.resolve()
    result = subprocess.run([str(executable), '-version'], capture_output=True, text=True,
                            check=True, timeout=15)
    if not re.search(r'version "25[.\-"]', result.stderr + result.stdout):
        raise ValueError('選択されたJavaは25ではありません。JAVA_HOMEとPATHを確認してください。')
    env['JAVA_HOME'] = str(executable.parent.parent)
    env['JAVA'] = str(executable)


def complete_distribution(destination: Path, archive_path: Path, release: str,
                          checksum: str) -> bool:
    marker = destination / '.distribution-sha1'
    if not marker.is_file() or marker.read_text() != checksum:
        return False
    with zipfile.ZipFile(archive_path) as archive:
        prefix = f'keycloak-{release}/'
        return all((destination / name[len(prefix):]).is_file()
                   for name in archive.namelist() if not name.endswith('/'))


@contextmanager
def lock(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        handle = path.open('x')
    except FileExistsError as error:
        raise ValueError(f'別の起動処理が使用中です: {path}') from error
    try:
        handle.close()
        yield
    finally:
        path.unlink(missing_ok=True)


def download(url: str, target: Path) -> None:
    with urllib.request.urlopen(url, timeout=60) as response, target.open('wb') as output:
        shutil.copyfileobj(response, output)


def valid_archive(path: Path, checksum: str, release: str) -> bool:
    if not path.is_file() or hashlib.sha1(path.read_bytes()).hexdigest() != checksum:
        return False
    try:
        with zipfile.ZipFile(path) as archive:
            prefix = f'keycloak-{release}/'
            names = archive.namelist()
            return (prefix + 'bin/kc.sh' in names and prefix + 'bin/kc.bat' in names
                    and all(name.startswith(prefix) and '..' not in Path(name).parts
                            and '\\' not in name for name in names)
                    and archive.testzip() is None)
    except zipfile.BadZipFile:
        return False


def distribution(root: Path, release: str, cache: Path) -> Path:
    cache.mkdir(parents=True, exist_ok=True)
    archive_path = cache / f'keycloak-{release}.zip'
    url = f'https://github.com/keycloak/keycloak/releases/download/{release}/keycloak-{release}.zip'
    with lock(cache / f'{release}.lock'):
        with urllib.request.urlopen(url + '.sha1', timeout=60) as response:
            checksum = response.read().decode().split()[0].lower()
        if not re.fullmatch('[0-9a-f]{40}', checksum):
            raise ValueError('公式チェックサムを解釈できません。')
        if not valid_archive(archive_path, checksum, release):
            with tempfile.TemporaryDirectory(dir=cache) as temporary:
                pending = Path(temporary) / 'download.zip'
                download(url, pending)
                if not valid_archive(pending, checksum, release):
                    raise ValueError('公式ZIPの整合性検証に失敗しました。起動しません。')
                pending.replace(archive_path)
        destination = root / '.local/keycloak' / release
        if not complete_distribution(destination, archive_path, release, checksum):
            destination.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(dir=destination.parent) as temporary:
                with zipfile.ZipFile(archive_path) as archive:
                    archive.extractall(temporary)
                extracted = Path(temporary) / f'keycloak-{release}'
                (extracted / '.distribution-sha1').write_text(checksum)
                if destination.exists():
                    shutil.rmtree(destination)
                extracted.replace(destination)
        return destination


def environment(root: Path) -> dict[str, str]:
    env = os.environ.copy()
    settings = {}
    managed = False
    path = root / '.env'
    if path.is_file():
        lines = path.read_text(encoding='utf-8').splitlines()
        for line in lines:
            if '=' in line and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1)
                settings[key.strip()] = value.strip().strip('\"\'')
        spec = importlib.util.spec_from_file_location('worktree_dev', Path(__file__).with_name('worktree-dev.py'))
        worktree = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(worktree)
        # 生成マーカーが移動・削除されても手書き設定として扱わず、元の形式を検証する。
        if 'CHRONOLIST_SLOT' in settings or any(line.strip() == worktree.MARKER for line in lines):
            settings = worktree.load_settings(root)
            env = worktree.compose_environment(settings)
            managed = True
    if not managed:
        settings.update(os.environ)
    # Composeの ${変数:-既定値} と同様、優先順位を解決した後に空文字を未設定として扱う。
    settings = {key: value for key, value in settings.items() if value}
    port = settings.get('CHRONOLIST_KEYCLOAK_PORT', '8180')
    if not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise ValueError('CHRONOLIST_KEYCLOAK_PORT は1〜65535が必要です。')
    env.update({
        'KC_DB': 'dev-mem', 'KC_HTTP_HOST': '127.0.0.1', 'KC_HTTP_PORT': port,
        'KC_HOSTNAME': settings.get('CHRONOLIST_KEYCLOAK_BASE_URL', f'http://localhost:{port}'),
        'KC_BOOTSTRAP_ADMIN_USERNAME': settings.get('CHRONOLIST_KEYCLOAK_ADMIN_USERNAME', 'dev-admin'),
        'KC_BOOTSTRAP_ADMIN_PASSWORD': settings.get('CHRONOLIST_KEYCLOAK_ADMIN_PASSWORD', 'dev-admin-password'),
        'CHRONOLIST_KEYCLOAK_REDIRECT_URI': settings.get('CHRONOLIST_KEYCLOAK_REDIRECT_URI', settings.get('CHRONOLIST_API_BASE_URL', 'http://localhost:8080') + '/login/oauth2/code/keycloak'),
        'CHRONOLIST_KEYCLOAK_CLIENT_SECRET': settings.get('CHRONOLIST_KEYCLOAK_CLIENT_SECRET', 'dev-client-secret'),
    })
    return env


def command(home: Path, windows: bool) -> list[str]:
    executable = home / 'bin' / ('kc.bat' if windows else 'kc.sh')
    return ([os.environ.get('COMSPEC', 'cmd.exe'), '/c', str(executable)] if windows
            else ['sh', str(executable)]) + ['start-dev', '--import-realm']


def start(root: Path) -> int:
    release = version(root)
    env = environment(root)
    check_java(env)
    cache = Path(os.environ.get('LOCALAPPDATA', Path.home() / '.cache')) / 'chronolist/keycloak'
    with lock(root / '.local/keycloak/start.lock'):
        home = distribution(root, release, cache)
        imports = home / 'data/import'
        imports.mkdir(parents=True, exist_ok=True)
        for source in ('realm/chronolist-realm.json', 'dev/chronolist-users-0.json'):
            shutil.copyfile(root / 'keycloak' / source, imports / Path(source).name)
        return subprocess.call(command(home, os.name == 'nt'), cwd=home, env=env)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['start'])
    parser.parse_args()
    try:
        return start(Path(__file__).resolve().parents[1])
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f'Keycloak を起動できません: {error}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
