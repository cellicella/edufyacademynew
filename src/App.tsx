/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { TidioChat } from './components/common/TidioChat';
import { MetaPixel } from './components/common/MetaPixel';
import { RouteSeo } from './components/seo/RouteSeo';
import { NotFoundPage } from './pages/public/NotFoundPage';
import { WhatsAppButton } from './components/common/WhatsAppButton';
import { AuthProvider } from './context/AuthContext';
import { CourseProgressProvider } from './context/CourseProgressContext';
import { CartWishlistProvider } from './context/CartWishlistContext';
import { SettingsProvider } from './context/SettingsContext';
import { MaintenanceGate } from './components/site/MaintenanceGate';
import { GoogleOneTap } from './components/auth/GoogleSignIn';
import { AuthLinkRescue } from './components/auth/AuthLinkRescue';

// Layouts
import { MainLayout } from './layouts/MainLayout';
import { StudentLayout } from './layouts/StudentLayout';
import { InstructorLayout } from './layouts/InstructorLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Public Pages
import { HomePage } from './pages/public/HomePage';
import { MarketplacePage } from './pages/public/MarketplacePage';
import { CourseDetailsPage } from './pages/public/CourseDetailsPage';
import { InternshipOfferPage } from './pages/public/InternshipOfferPage';
import { CategoriesPage } from './pages/public/CategoriesPage';
import { InstructorsPage } from './pages/public/InstructorsPage';
import { InstructorDetailsPage } from './pages/public/InstructorDetailsPage';
import { CertificateVerificationPage } from './pages/public/CertificateVerificationPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { FaqPage } from './pages/public/FaqPage';
import { LegalPage } from './pages/public/LegalPage';
import { BecomeInstructorPage } from './pages/public/BecomeInstructorPage';
import { BundlesPage } from './pages/public/BundlesPage';
import { BundleDetailsPage } from './pages/public/BundleDetailsPage';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

// Student Portal Pages
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { MyCoursesPage } from './pages/student/MyCoursesPage';
import { LearningPlayerPage } from './pages/student/LearningPlayerPage';
import { QuizPage } from './pages/student/QuizPage';
import { StudentCertificatesPage } from './pages/student/StudentCertificatesPage';
import { StudentWishlistPage } from './pages/student/StudentWishlistPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';

// Instructor Portal Pages
import { InstructorDashboardPage } from './pages/instructor/InstructorDashboardPage';
import { InstructorCoursesPage } from './pages/instructor/InstructorCoursesPage';
import { CourseCreatorPage } from './pages/instructor/CourseCreatorPage';
import { InstructorStudentsPage } from './pages/instructor/InstructorStudentsPage';
import { InstructorEarningsPage } from './pages/instructor/InstructorEarningsPage';

// Admin Portal Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminConversionsPage } from './pages/admin/AdminConversionsPage';
import { AdminRevenuePage } from './pages/admin/AdminRevenuePage';
import { AdminBundlesPage } from './pages/admin/AdminBundlesPage';
import { AdminLessonImporterPage } from './pages/admin/AdminLessonImporterPage';
import { AdminInstructorsPage } from './pages/admin/AdminInstructorsPage';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage';
import { AdminCertificatesPage } from './pages/admin/AdminCertificatesPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminBannersPage } from './pages/admin/AdminBannersPage';
import { AdminOffersPage } from './pages/admin/AdminOffersPage';
import { AuthCallbackPage } from './pages/auth/AuthCallbackPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminBlogPage } from './pages/admin/AdminBlogPage';
import { BlogListingPage } from './pages/public/BlogListingPage';
import { BlogDetailsPage } from './pages/public/BlogDetailsPage';
import { AdminSettingsPage } from './pages/admin/settings/AdminSettingsPage';

// Scroll to top helper
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <SettingsProvider>
    <AuthProvider>
      <CourseProgressProvider>
        <CartWishlistProvider>
          <BrowserRouter>
            <ScrollToTop />
            <RouteSeo />
            <MetaPixel />
            <GoogleOneTap />
            <AuthLinkRescue />
            <MaintenanceGate>
            <Routes>
              {/* Public Website Routes */}
              <Route path="/" element={<MainLayout />}>
                <Route index element={<HomePage />} />
                <Route path="courses" element={<MarketplacePage />} />
                <Route path="courses/:id" element={<CourseDetailsPage />} />
                <Route path="how-to-land-your-first-internship" element={<InternshipOfferPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="bundles" element={<BundlesPage />} />
                <Route path="bundles/:id" element={<BundleDetailsPage />} />
                <Route path="instructors" element={<InstructorsPage />} />
                <Route path="instructors/:id" element={<InstructorDetailsPage />} />
                <Route path="verify-certificate" element={<CertificateVerificationPage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="contact" element={<ContactPage />} />
                <Route path="become-instructor" element={<BecomeInstructorPage />} />
                <Route path="faq" element={<FaqPage />} />
                <Route path="blog" element={<BlogListingPage />} />
                <Route path="blog/:slug" element={<BlogDetailsPage />} />
                <Route path="privacy" element={<LegalPage />} />
                <Route path="terms" element={<LegalPage />} />
                <Route path="refund" element={<LegalPage />} />
              </Route>

              {/* Authentication Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />

              {/* Learning Player & Quiz (Immersive Full Screen) */}
              <Route
                path="/learn/:courseId"
                element={
                  <ProtectedRoute allowedRoles={['student', 'instructor', 'admin']}>
                    <LearningPlayerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/learn/:courseId/quiz/:quizId"
                element={
                  <ProtectedRoute allowedRoles={['student', 'instructor', 'admin']}>
                    <QuizPage />
                  </ProtectedRoute>
                }
              />

              {/* Student Application Portal */}
              <Route
                path="/student"
                element={
                  <ProtectedRoute allowedRoles={['student', 'instructor', 'admin']}>
                    <StudentLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StudentDashboardPage />} />
                <Route path="courses" element={<MyCoursesPage />} />
                <Route path="certificates" element={<StudentCertificatesPage />} />
                <Route path="wishlist" element={<StudentWishlistPage />} />
                <Route path="profile" element={<StudentProfilePage />} />
              </Route>

              {/* Instructor Studio Portal */}
              <Route
                path="/instructor"
                element={
                  <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                    <InstructorLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<InstructorDashboardPage />} />
                <Route path="courses" element={<InstructorCoursesPage />} />
                <Route path="courses/new" element={<CourseCreatorPage />} />
                <Route path="courses/:id/edit" element={<CourseCreatorPage />} />
                <Route path="students" element={<InstructorStudentsPage />} />
                <Route path="earnings" element={<InstructorEarningsPage />} />
              </Route>

              {/* Admin Governance Portal */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="courses" element={<AdminCoursesPage />} />
                <Route path="courses/new" element={<CourseCreatorPage />} />
                <Route path="courses/:id/edit" element={<CourseCreatorPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="conversions" element={<AdminConversionsPage />} />
                <Route path="revenue" element={<AdminRevenuePage />} />
                <Route path="bundles" element={<AdminBundlesPage />} />
                <Route path="lesson-import" element={<AdminLessonImporterPage />} />
                <Route path="instructors" element={<AdminInstructorsPage />} />
                <Route path="students" element={<AdminStudentsPage />} />
                <Route path="certificates" element={<AdminCertificatesPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="blog" element={<AdminBlogPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="banners" element={<AdminBannersPage />} />
                <Route path="offers" element={<AdminOffersPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="settings/:section" element={<AdminSettingsPage />} />
              </Route>

              {/* 404 Catch-All (noindex; the web server answers unknown addresses with HTTP 404) */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            </MaintenanceGate>
            <WhatsAppButton />
            <TidioChat />
          </BrowserRouter>
        </CartWishlistProvider>
      </CourseProgressProvider>
    </AuthProvider>
    </SettingsProvider>
  );
}
