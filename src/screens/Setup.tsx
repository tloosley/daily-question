import { PlainPage } from '../components/Page.tsx';

/** Shown until src/firebaseConfig.ts has been filled in. */
export function Setup() {
  return (
    <PlainPage title="Almost ready">
      <p>The app is running, but it has not been connected to Firebase yet.</p>
      <ol className="list-decimal space-y-2 pl-6">
        <li>Follow the Firebase steps in the README.</li>
        <li>
          Copy your web app’s config into <code className="text-sm">src/firebaseConfig.ts</code>.
        </li>
        <li>Commit the change. This page will be replaced by the sign-in screen.</li>
      </ol>
    </PlainPage>
  );
}
