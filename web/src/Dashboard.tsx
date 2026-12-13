import { useAccountProfile } from './pages/EventPermissions';

export default function Dashboard() {
  const { profile } = useAccountProfile();

  return (
    <main className="evently-dashboard">
      <h1>Dashboard</h1>
      {profile.status === 'ready' && (
        <div className="evently-welcome">
          <p>Welcome back, {profile.user.name}</p>
        </div>
      )}
    </main>
  );
}
