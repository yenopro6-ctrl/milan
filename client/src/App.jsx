import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { NotFound, RequireAuth } from './components/ui.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Courses from './pages/Courses.jsx';
import CourseDetail from './pages/CourseDetail.jsx';
import Lesson from './pages/Lesson.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Premium from './pages/Premium.jsx';
import Profile from './pages/Profile.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="cours" element={<Courses />} />
        <Route path="cours/:slug" element={<CourseDetail />} />
        <Route path="lecons/:id" element={<Lesson />} />
        <Route path="connexion" element={<Login />} />
        <Route path="inscription" element={<Register />} />
        <Route path="premium" element={<Premium />} />
        <Route
          path="tableau-de-bord"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="profil"
          element={
            <RequireAuth>
              <Profile />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
