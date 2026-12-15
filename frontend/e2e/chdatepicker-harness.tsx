import 'bootstrap/dist/css/bootstrap.min.css';
import { createRoot } from 'react-dom/client';
import { DatePickerStates } from './CHDatePickerStates';

// 製品と同じ順序でBootstrapを読み込む。ProviderはCHDatePicker内部に任せる。
createRoot(document.getElementById('root')!).render(<DatePickerStates />);
