import './App.css';
import { Providers } from '../Providers';
import { Router } from '../Router';

export function App() {
  return (
    <div className="app">
      <Providers>
        <Router />
      </Providers>
    </div>
  );
}
