import 'bootstrap/dist/css/bootstrap.min.css';
import { createRoot } from 'react-dom/client';
import { DateTimePickerStates } from './CHDateTimePickerStates';

// アプリと同じ順番でBootstrapを読み込み、状態一覧を描画する。
createRoot(document.getElementById('root')!).render(<DateTimePickerStates />);
