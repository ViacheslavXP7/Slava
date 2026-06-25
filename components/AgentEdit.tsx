
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { AGENT_COLORS, INTERLOCUTOR_VOICE } from '../lib/presets/agents';
import Modal from './Modal';
import c from 'classnames';
import { useAgent, useUI } from '../lib/state';

export default function EditAgent() {
  const { current: agent, setName, setBodyColor, setVoice } = useAgent();
  const { setShowAgentEdit } = useUI();

  function onClose() {
    setShowAgentEdit(false);
  }

  return (
    <Modal onClose={() => onClose()}>
      <div className="editAgent">
        <div>
          <form onSubmit={e => e.preventDefault()}>
            <div>
              <input
                className="largeInput"
                type="text"
                placeholder="Ім'я"
                value={agent.name}
                aria-label="Ім'я агента"
                onChange={e => setName(e.target.value)}
              />
            </div>

            <div>
              <label>
                Особистість
                <textarea
                  value={agent.personality}
                  rows={7}
                  placeholder="Як мені поводитися? Яка моя мета? Як би ви описали мою особистість?"
                  aria-label="Опис особистості агента"
                  readOnly
                />
              </label>
            </div>
          </form>
        </div>

        <div>
          <div>
            <ul className="colorPicker" aria-label="Вибір кольору агента">
              {AGENT_COLORS.map((color, i) => (
                <li
                  key={i}
                  className={c({ active: color === agent.bodyColor })}
                  style={{ backgroundColor: color }}
                  aria-label={
                    color === agent.bodyColor
                      ? `Поточний колір: ${color}`
                      : `Колір: ${color}`
                  }
                  onClick={() => setBodyColor(color)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setBodyColor(color);
                    }
                  }}
                ></li>
              ))}
            </ul>
          </div>
          
          <div className="voicePicker" style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', maxWidth: '280px' }}>
            <label htmlFor="voiceSelect" style={{ fontWeight: 500, fontSize: '14px', color: '#eaeaea' }}>Голос:</label>
            <select
              id="voiceSelect"
              value={agent.voice}
              onChange={e => setVoice(e.target.value as INTERLOCUTOR_VOICE)}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: 'white',
                fontSize: '14px',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="Charon" style={{ background: '#1a1f2c' }}>Charon (Баритон — глибокий чоловічий)</option>
              <option value="Fenrir" style={{ background: '#1a1f2c' }}>Fenrir (Мужній чоловічий)</option>
              <option value="Puck" style={{ background: '#1a1f2c' }}>Puck (Енергійний чоловічий)</option>
              <option value="Zephyr" style={{ background: '#1a1f2c' }}>Zephyr (Дружній чоловічий)</option>
              <option value="Kore" style={{ background: '#1a1f2c' }}>Kore (Теплий жіночий)</option>
            </select>
          </div>
        </div>
        <button onClick={() => onClose()} className="button primary">
          Готово
        </button>
      </div>
    </Modal>
  );
}
