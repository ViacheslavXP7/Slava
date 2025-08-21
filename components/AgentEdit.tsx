
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { AGENT_COLORS } from '../lib/presets/agents';
import Modal from './Modal';
import c from 'classnames';
import { useAgent, useUI } from '../lib/state';

export default function EditAgent() {
  const agent = useAgent(state => state.current);
  const { setShowAgentEdit } = useUI();

  function onClose() {
    setShowAgentEdit(false);
  }

  return (
    <Modal onClose={() => onClose()}>
      <div className="editAgent">
        <div>
          <form>
            <div>
              <input
                className="largeInput"
                type="text"
                placeholder="Ім'я"
                value={agent.name}
                aria-label="Ім'я агента"
                readOnly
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
                ></li>
              ))}
            </ul>
          </div>
          {/* Voice picker removed */}
        </div>
        <button onClick={() => onClose()} className="button primary">
          Готово
        </button>
      </div>
    </Modal>
  );
}
