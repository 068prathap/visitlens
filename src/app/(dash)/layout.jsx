import Logo from '@/components/Logo';
import { requireUser } from '@/lib/auth';
import { logout } from './actions';

export default async function DashLayout({ children }) {
  const user = await requireUser();
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <a href="/" className="brand"><Logo /> Visitlens</a>
          <div className="account">
            <span className="who small hideSm" title={user.email}>{user.name}</span>
            <form action={logout}>
              <button className="linkBtn" type="submit">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="wrap">{children}</main>
    </>
  );
}
