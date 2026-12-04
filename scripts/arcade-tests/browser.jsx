// Isolated UI harness: uses the real components/services with an in-memory database.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import AdminArcadeSettings from '../../src/components/AdminArcadeSettings';
import EndlessArcade from '../../src/components/EndlessArcade';
import { db } from './firebase.mjs';
import '../../src/index.css';
db.set('users/qa-student', { xp: 0, currency: 0 });
function Harness() {
  const [view, setView] = useState('student');
  return <main className="mx-auto max-w-6xl p-4 sm:p-8 theme-bg min-h-screen"><h1 className="text-2xl font-bold mb-4">Arcade QA · isolated data</h1><div className="flex gap-3 mb-5"><button className="rounded-lg bg-indigo-600 text-white px-4 py-2" onClick={() => setView('student')}>Student view</button><button className="rounded-lg bg-slate-700 text-white px-4 py-2" onClick={() => setView('admin')}>Teacher view</button></div>
    {view === 'admin' ? <AdminArcadeSettings /> : <EndlessArcade userId="qa-student" labels={{ xp: 'XP', currency: 'Credits' }} sources={{}} />}</main>;
}
createRoot(document.getElementById('root')).render(<Harness />);
