import 'bootstrap/dist/css/bootstrap.min.css';
import { createRoot } from 'react-dom/client';
import { DropdownStates } from './CHDropdownStates';

// 実アプリ同様にBootstrapの読込後に描画する。
createRoot(document.getElementById('root')!).render(<DropdownStates />);
