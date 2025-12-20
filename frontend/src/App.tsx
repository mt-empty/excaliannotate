import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import AnnotatePage from './pages/AnnotatePage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/annotate/:sessionId" element={<AnnotatePage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
