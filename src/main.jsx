import { createRoot } from 'react-dom/client';
import HomePage from './pages/HomePage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

const rootElement = document.getElementById('root');

if (rootElement) {
  const isAdmin = rootElement.dataset.page === 'admin';
  const isAccount = rootElement.dataset.page === 'account';
  if (isAdmin) {
    import('./styles/admin.css');
  } else {
    import('./styles/site.css');
  }

  const page = isAdmin
    ? <AdminPage />
    : (
      <AuthProvider>
        {isAccount ? <AccountPage /> : <HomePage />}
      </AuthProvider>
    );

  createRoot(rootElement).render(page);
}
