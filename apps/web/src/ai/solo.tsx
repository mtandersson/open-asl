import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { SK_S7, SK_S8 } from '@asl/content';
import { GameScreen } from '../GameScreen';
import { useLocalGame, type Session } from '../game/session';
import { balanced, accepted, selected, policyName } from './ladder';
import { chooseLocal } from './s7';
import '../styles.css';

// Local development harness only. No lobby, recorded matches, or online opponents.
function Solo({
  human,
  quit,
  version,
  scenario,
}: {
  scenario: typeof SK_S7;
  human: string;
  quit: () => void;
  version: number;
}) {
  const [seed] = useState(() => crypto.randomUUID());
  const { engine, state, act, actionCount, ...rest } = useLocalGame(scenario, seed);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const bot = scenario.sides.find((s) => s.side !== human)!.side;
  const owner = engine.currentDecision(state)?.owner;
  const playing = !state.result && owner === bot;
  useEffect(() => {
    if (!playing || busy || paused || error) return;
    const timer = window.setTimeout(() => {
      try {
        const reason = act(chooseLocal(engine, state, bot, version));
        if (reason) setError(reason);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [playing, busy, paused, error, engine, state, bot, act, version]);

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
        scenario={scenario}
        session={session}
        viewKey={'solo.' + scenario.id}
        players={{ [human]: 'You', [bot]: 'Local bot' }}
        onResolvingChange={setBusy}
        onQuit={quit}
        quitLabel="End local game"
      />
      {state.result && (
        <output>
          Game over: {state.result.winner ?? 'draw'} · {actionCount} actions
        </output>
      )}
      {!state.result && (
        <div className={playing ? 'online-strip' : 'online-strip mine'}>
          <span>
            Local · {policyName(version)} · #{actionCount}
          </span>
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
              {!playing && !busy && owner === human && (
                <button
                  onClick={() => {
                    try {
                      const reason = act(chooseLocal(engine, state, human, version));
                      if (reason) setError(reason);
                    } catch (e) {
                      setError(e instanceof Error ? e.message : String(e));
                    }
                  }}
                >
                  Play suggested move
                </button>
              )}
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
  const [scenario, change] = useState(SK_S7);
  const [version, select] = useState(selected);
  const [human, play] = useState('');
  if (human)
    return <Solo scenario={scenario} version={version} human={human} quit={() => play('')} />;
  return (
    <main style={{ maxWidth: 560, margin: '12vh auto', padding: 24 }}>
      <small>LOCAL SOLO TEST · STARTER KIT 1</small>
      <h1>{scenario.title}</h1>
      <label>
        Scenario{' '}
        <select
          value={scenario.id}
          onChange={(e) => {
            change(e.target.value === SK_S8.id ? SK_S8 : SK_S7);
            if (version >= -10) select(selected);
          }}
        >
          <option value={SK_S7.id}>S7 · {SK_S7.title}</option>
          <option value={SK_S8.id}>S8 · {SK_S8.title}</option>
        </select>
      </label>
      <p>
        Choose your side. Balanced bots play both scenarios. Older policies are available on S7
        only; L10 is the selected A4 baseline, not a proven upgrade. Closing or reloading ends the
        game.
      </p>
      <label>
        Local opponent{' '}
        <select value={version} onChange={(e) => select(Number(e.target.value))}>
          {balanced.map((id) => (
            <option key={-id} value={-id}>
              {policyName(-id)}
            </option>
          ))}
          {scenario === SK_S7 &&
            accepted.map((candidate, i) => (
              <option key={-i - 1} value={-i - 1}>
                {policyName(-i - 1)} (policy {candidate})
              </option>
            ))}
          {scenario === SK_S7 &&
            Array.from({ length: 11 }, (_, i) => (
              <option key={i} value={i}>
                {policyName(i)}
              </option>
            ))}
        </select>
      </label>
      <div style={{ display: 'flex', gap: 12 }}>
        {scenario.sides.map((s) => (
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
