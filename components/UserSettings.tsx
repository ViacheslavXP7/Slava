
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import Modal from './Modal';
import { useUI, useUser } from '../lib/state';

export default function UserSettings() {
  const { name, info, setInfo } = useUser(); // Removed setName
  const { setShowUserConfig } = useUI();

  return (
    <Modal onClose={() => setShowUserConfig(false)}>
      <div className="userSettings">
        <p>
          Це простий інструмент, який дозволяє вам створювати, тестувати та спілкуватися з налаштовуваними AI-персонажами в реальному часі.
        </p>

        <form
          onSubmit={e => {
            e.preventDefault();
            setShowUserConfig(false);
          }}
        >
          <p>Додавання цієї необов'язкової інформації зробить спілкування більш захоплюючим:</p>

          <div>
            <p id="userNameLabel">Ваше ім'я</p>
            {/* Display user's name statically as it's no longer editable */}
            <p aria-labelledby="userNameLabel">{name}</p>
          </div>

          <div>
            <p id="userInfoLabel">Ваша інформація</p>
            <textarea
              rows={3}
              name="info"
              value={info}
              onChange={e => setInfo(e.target.value)}
              placeholder="Що нам слід знати про вас... Уподобання, антипатії, хобі, інтереси, улюблені фільми, книги, серіали, їжа тощо."
              aria-labelledby="userInfoLabel"
            />
          </div>

          <button className="button primary">Готово</button>
        </form>
      </div>
    </Modal>
  );
}
