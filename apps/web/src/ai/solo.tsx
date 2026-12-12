import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { SK_S7 } from '@asl/content';
import { GameScreen } from '../GameScreen';
import { useLocalGame, type Session } from '../game/session';
import { chooseLocal } from './s7';
import '../styles.css';

// Local development harness only. No lobby, recorded matches, or online opponents.
function Solo({ human, quit }: { human: string; quit: () => void }) {
  const [seed] = useState(() => crypto.randomUUID());
  const { engine, state, act, actionCount, ...rest } = useLocalGame(SK_S7, seed);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const bot = SK_S7.sides.find((s) => s.side !== human)!.side;
  const owner = engine.currentDecision(state)?.owner;
  const playing = !state.result && owner === bot;
  useEffect(() => {
    if (!playing || busy || paused || error) return;
    const timer = window.setTimeout(() => {
      try {
        const choices = engine.legalActions(state, bot);
        const reason = act(chooseLocal(choices, state, bot));
        if (reason) setError(reason);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [playing, busy, paused, error, engine, state, bot, act]);

  const session: Session = {
    ...rest,
    engine,
    state,
    actionCount,
    mySide: human,
    canUndo: false,
    undo: () => {},
    act: owner === human ? act : () => 'Waiting for the local opponent',
  };
  return (
    <>
      <GameScreen
        scenario={SK_S7}
        session={session}
        viewKey="solo.s7"
        players={{ [human]: 'You', [bot]: 'Local bot' }}
        onResolvingChange={setBusy}
        onQuit={quit}
        quitLabel="End local game"
      />
      {!state.result && (
        <div className={playing ? 'online-strip' : 'online-strip mine'}>
          <span>Local · S7 · #{actionCount}</span>
          {error ? (
            <>
              <span role="alert">{error}</span>
              <button onClick={() => setError('')}>Retry</button>
            </>
          ) : (
            <>
              <span className="status">
                {busy ? 'Resolving' : playing ? (paused ? 'Paused' : 'Local bot') : 'Your move'}
              </span>
              <button onClick={() => setPaused(!paused)}>
                {paused ? 'Resume bot' : 'Pause bot'}
              </button>
            </>
          )}
          <button onClick={quit}>Exit</button>
        </div>
      )}
    </>
  );
}

function Start() {
  const [human, play] = useState('');
  if (human) return <Solo human={human} quit={() => play('')} />;
  return (
    <main style={{ maxWidth: 560, margin: '12vh auto', padding: 24 }}>
      <small>LOCAL SOLO TEST · STARTER KIT 1</small>
      <h1>{SK_S7.title}</h1>
      <p>
        Choose your side. The other side plays random legal moves. No account needed. Closing or
        reloading ends the game.
      </p>
      <div style={{ display: 'flex', gap: 12 }}>
        {SK_S7.sides.map((s) => (
          <button key={s.side} onClick={() => play(s.side)}>
            Play {s.name}
          </button>
        ))}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter>
      <Start />
    </MemoryRouter>
  </StrictMode>,
);
