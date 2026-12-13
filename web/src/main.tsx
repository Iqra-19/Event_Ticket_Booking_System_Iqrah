// Browser entry point: mounts the React app inside the router on the page's #root element.

import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

const container = document.getElementById('root');

if (!container) {
  throw new Error('React root element is missing');
}

createRoot(container).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
