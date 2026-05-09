'use client';

import { useParams, useRouter } from 'next/navigation';
import { useTimelineData } from '../../lib/storage';
import HelpButton from '../../components/HelpButton/HelpButton';

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id;
  const { data, loaded } = useTimelineData(id);

  if (!loaded) {
    return (
      <div style={{ padding: '48px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading timeline...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '48px 24px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn btn-ghost" onClick={() => router.push('/')} aria-label="Back to dashboard">
            ← Back
          </button>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 600 }}>Timeline Editor</h1>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-ghost">Switch Theme</button>
          <button className="btn btn-primary">📷 Snapshot</button>
        </div>
      </header>

      <div className="glass" style={{ padding: '40px', minHeight: '500px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>
          {data.tasks.length === 0 ? '🎯 Click + to add your first task' : `${data.tasks.length} tasks loaded`}
        </p>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Timeline ID: {id}</p>
      </div>

      <HelpButton />
    </div>
  );
}
