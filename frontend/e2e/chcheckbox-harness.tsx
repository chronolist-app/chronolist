import 'bootstrap/dist/css/bootstrap.min.css';
import { createRoot } from 'react-dom/client';
import { CheckboxStates } from './CHCheckboxStates';

// 実アプリ同様にBootstrapの読込後に描画する。
createRoot(document.getElementById('root')!).render(<CheckboxStates />);
