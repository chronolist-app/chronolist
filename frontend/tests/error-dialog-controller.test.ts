import assert from 'node:assert/strict';
import test from 'node:test';
import { createErrorDialogController } from '../src/components/error-dialog/error-dialog-controller.ts';
import type { ErrorDialogAction, RecoveryResult } from '../src/components/error-dialog/types.ts';

const error = { title: '最初のエラー', description: '元の説明' };
function setup() {
    const calls: string[] = [];
    const controller = createErrorDialogController({ reload: () => { calls.push('reload'); }, navigate: to => { calls.push(to); } });
    return { controller, calls };
}
function deferred() {
    let resolve!: (result: RecoveryResult) => void;
    const promise = new Promise<RecoveryResult>(done => { resolve = done; });
    return { promise, resolve };
}

test('最初の要求を同時・時間差・復旧中にも保持し、成功後は次を表示する', async () => {
    const { controller } = setup();
    const pending = deferred();
    const actions: ErrorDialogAction[] = [{ id: 'recover', label: '復旧', type: 'recover', run: () => pending.promise }];
    controller.showError({ ...error, actions });
    const first = controller.getSnapshot();
    controller.showError({ title: 'B', description: 'B' });
    assert.equal(controller.getSnapshot(), first);
    await Promise.resolve();
    controller.showError({ title: 'B', description: 'B' });
    assert.equal(controller.getSnapshot(), first);
    const running = controller.execute('recover');
    controller.showError({ title: 'B', description: 'B' });
    assert.equal(controller.getSnapshot()?.error.title, error.title);
    pending.resolve({ success: true });
    await running;
    assert.equal(controller.getSnapshot(), null);
    controller.showError({ title: 'C', description: 'C' });
    assert.equal(controller.getSnapshot()?.error.title, 'C');
});

for (const actions of [undefined, []]) {
    test(`既定の再読み込みを1つ設定する: ${String(actions)}`, async () => {
        const { controller, calls } = setup();
        assert.equal(controller.getSnapshot(), null);
        controller.showError({ ...error, actions });
        assert.deepEqual(controller.getSnapshot()?.actions, [{ id: 'reload', label: '再読み込み', type: 'reload' }]);
        await controller.execute('unknown');
        assert.deepEqual(calls, []);
        await controller.execute('reload');
        assert.deepEqual(calls, ['reload']);
        assert.equal(controller.getSnapshot()?.error.title, error.title);
        assert.equal(controller.getSnapshot()?.activeActionId, 'reload');
    });
}

for (const asynchronous of [false, true]) {
    for (const result of [{ success: true }, { success: false }, { success: false, message: '再試行してください' }, undefined, true, { success: 'true' }, null]) {
        test(`明示的な成功だけ解除する: async=${asynchronous}, result=${JSON.stringify(result)}`, async () => {
            const { controller } = setup();
            const run = () => asynchronous ? Promise.resolve(result) : result;
            const actions: ErrorDialogAction[] = [
                { id: 'recover', label: '復旧', type: 'recover', run: run as () => RecoveryResult | Promise<RecoveryResult> },
                { id: 'reload', label: '再読み込み', type: 'reload' },
            ];
            controller.showError({ ...error, actions });
            await controller.execute('recover');
            const snapshot = controller.getSnapshot();
            if (result && typeof result === 'object' && result.success === true) {
                assert.equal(snapshot, null);
            } else {
                assert.deepEqual(snapshot?.error, { ...error, actions });
                assert.deepEqual(snapshot?.actions, actions);
                assert.equal(snapshot?.activeActionId, null);
                assert.ok(snapshot?.failureMessage);
                if (result && typeof result === 'object' && 'message' in result) assert.equal(snapshot?.failureMessage, result.message);
            }
        });
    }
}

for (const asynchronous of [false, true]) {
    test(`例外の内部情報を表示しない: async=${asynchronous}`, async () => {
        const { controller } = setup();
        controller.showError({ ...error, actions: [{ id: 'recover', label: '復旧', type: 'recover', run: () => {
            if (asynchronous) return Promise.reject(new Error('秘密の内部情報'));
            throw new Error('秘密の内部情報');
        } }] });
        await controller.execute('recover');
        assert.equal(controller.getSnapshot()?.activeActionId, null);
        assert.ok(controller.getSnapshot()?.failureMessage);
        assert.ok(!controller.getSnapshot()?.failureMessage?.includes('秘密'));
    });
}

test('同じ操作と別操作の連打を同期的に防ぎ、失敗後は別操作が可能', async () => {
    const { controller, calls } = setup();
    const pending = deferred();
    let runs = 0;
    controller.showError({ ...error, actions: [
        { id: 'recover', label: '復旧', type: 'recover', run: () => { runs++; return pending.promise; } },
        { id: 'navigate', label: 'ログイン', type: 'navigate', to: '/login' },
    ] });
    const running = controller.execute('recover');
    assert.equal(controller.getSnapshot()?.activeActionId, 'recover');
    await controller.execute('recover');
    await controller.execute('navigate');
    assert.equal(runs, 1);
    assert.deepEqual(calls, []);
    pending.resolve({ success: false });
    await running;
    await controller.execute('navigate');
    assert.deepEqual(calls, ['/login']);
    assert.equal(controller.getSnapshot()?.activeActionId, 'navigate');
    assert.equal(controller.getSnapshot()?.error.title, error.title);
});

for (const type of ['reload', 'navigate'] as const) {
    test(`${type}の例外後は再試行できる`, async () => {
        let calls = 0;
        const fail = () => { calls++; throw new Error('内部情報'); };
        const controller = createErrorDialogController({ reload: fail, navigate: fail });
        controller.showError({ ...error, actions: [{ id: type, label: '操作', type, to: '/login' }] });
        await controller.execute(type);
        assert.equal(controller.getSnapshot()?.activeActionId, null);
        assert.ok(controller.getSnapshot()?.failureMessage);
        assert.ok(!controller.getSnapshot()?.failureMessage?.includes('内部情報'));
        await controller.execute(type);
        assert.equal(calls, 2);
    });
}

test('購読解除後の遅延結果は通知せず、再購読で状態を受け取れる', async () => {
    const { controller } = setup();
    const pending = deferred();
    let notifications = 0;
    const listener = () => { notifications++; };
    const unsubscribe = controller.subscribe(listener);
    controller.showError({ ...error, actions: [{ id: 'recover', label: '復旧', type: 'recover', run: () => pending.promise }] });
    const running = controller.execute('recover');
    assert.equal(notifications, 2);
    unsubscribe();
    pending.resolve({ success: false });
    await running;
    assert.equal(notifications, 2);
    const unsubscribeAgain = controller.subscribe(listener);
    await controller.execute('recover');
    assert.equal(notifications, 4);
    unsubscribeAgain();
    assert.equal(controller.getSnapshot(), controller.getSnapshot());
});
