import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import { WorkflowPlaceholders } from '@/components/WorkflowPlaceholders';
import AdminPage from '@/pages/AdminPage';
import UnternehmensstammdatenPage from '@/pages/UnternehmensstammdatenPage';
import AktivaErfassungPage from '@/pages/AktivaErfassungPage';
import PassivaErfassungPage from '@/pages/PassivaErfassungPage';
import PublicFormUnternehmensstammdaten from '@/pages/public/PublicForm_Unternehmensstammdaten';
import PublicFormAktivaErfassung from '@/pages/public/PublicForm_AktivaErfassung';
import PublicFormPassivaErfassung from '@/pages/public/PublicForm_PassivaErfassung';
// <public:imports>
// </public:imports>
// <custom:imports>
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a0f1023571bbf0fb758881a" element={<PublicFormUnternehmensstammdaten />} />
              <Route path="public/6a0f102d02b767e7d76198db" element={<PublicFormAktivaErfassung />} />
              <Route path="public/6a0f102f02155211fd963880" element={<PublicFormPassivaErfassung />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<><div className="mb-8"><WorkflowPlaceholders /></div><DashboardOverview /></>} />
                <Route path="unternehmensstammdaten" element={<UnternehmensstammdatenPage />} />
                <Route path="aktiva-erfassung" element={<AktivaErfassungPage />} />
                <Route path="passiva-erfassung" element={<PassivaErfassungPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
