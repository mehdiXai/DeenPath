import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router-dom'

import PageLoader from './components/PageLoader'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import { AuthProvider } from './contexts/AuthContext'
import { FavoritesProvider } from './contexts/FavoritesContext'
import { ToastProvider } from './contexts/ToastContext'
import MainLayout from './layouts/MainLayout'
import HomePage from './pages/HomePage'



// Route-level code splitting: only the homepage ships in the initial bundle.
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'))
const CategoryDetailPage = lazy(() => import('./pages/CategoryDetailPage'))
const CollectionDetailPage = lazy(() => import('./pages/CollectionDetailPage'))
const CollectionsPage = lazy(() => import('./pages/CollectionsPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'))
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ResourceDetailPage = lazy(() => import('./pages/ResourceDetailPage'))
const SearchResultsPage = lazy(() => import('./pages/SearchResultsPage'))
const StaticPage = lazy(() => import('./pages/StaticPage'))

const Private = ({ children }: { children: ReactNode }) => <ProtectedRoute>{children}</ProtectedRoute>

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <FavoritesProvider>
          <ScrollToTop />
          <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route index element={<HomePage />} />
              <Route path="search" element={<SearchResultsPage />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="categories/:slug" element={<CategoryDetailPage />} />
              <Route path="resources/:type/:id" element={<ResourceDetailPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
              <Route path="favorites" element={<Private><FavoritesPage /></Private>} />
              <Route path="history" element={<Private><HistoryPage /></Private>} />
              <Route path="collections" element={<Private><CollectionsPage /></Private>} />
              <Route path="collections/:id" element={<Private><CollectionDetailPage /></Private>} />
              <Route path="profile" element={<Private><ProfilePage /></Private>} />
              <Route path="about" element={<StaticPage page="about" />} />
              <Route path="privacy" element={<StaticPage page="privacy" />} />
              <Route path="terms" element={<StaticPage page="terms" />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
          </Suspense>
        </FavoritesProvider>
      </AuthProvider>
    </ToastProvider>
  )
}
