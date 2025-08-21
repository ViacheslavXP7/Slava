
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { useLiveAPIContext } from '../../contexts/LiveAPIContext';
import React, { useEffect, useState } from 'react';

export interface ExtendedErrorType {
  code?: number;
  message?: string;
  status?: string;
}

export default function ErrorScreen() {
  const { client } = useLiveAPIContext();
  const [error, setError] = useState<{ message?: string } | null>(null);

  useEffect(() => {
    function onError(error: ErrorEvent) {
      console.error(error);
      setError(error);
    }

    client.on('error', onError);

    return () => {
      client.off('error', onError);
    };
  }, [client]);

  const quotaErrorMessage =
    'У Gemini Live API в AI Studio є обмежена безкоштовна квота на кожен день. Повертайтеся завтра, щоб продовжити.';

  let errorMessage = 'Щось пішло не так. Будь ласка, спробуйте ще раз.';
  let rawMessage: string | null = null;
  let tryAgainOption = true;

  if (error?.message) {
    if (error.message.includes('RESOURCE_EXHAUSTED')) {
      errorMessage = quotaErrorMessage;
      tryAgainOption = false;
    } else if (error.message.includes('The service is currently unavailable')) {
      errorMessage =
        'Сервіс тимчасово недоступний. Будь ласка, спробуйте ще раз пізніше.';
      tryAgainOption = true;
    } else {
      rawMessage = error.message;
    }
  }

  if (!error) {
    return <div style={{ display: 'none' }} />;
  }

  return (
    <div className="error-screen" role="alertdialog" aria-labelledby="error-message" aria-describedby="error-details">
      <div
        style={{
          fontSize: 48,
        }}
        aria-hidden="true"
      >
        💔
      </div>
      <div
        id="error-message"
        className="error-message-container"
        style={{
          fontSize: 22,
          lineHeight: 1.2,
          opacity: 0.5,
        }}
      >
        {errorMessage}
      </div>
      {tryAgainOption ? (
        <button
          className="close-button"
          onClick={() => {
            setError(null);
          }}
        >
          Закрити
        </button>
      ) : null}
      {rawMessage ? (
        <div
          id="error-details"
          className="error-raw-message-container"
          style={{
            fontSize: 15,
            lineHeight: 1.2,
            opacity: 0.4,
          }}
        >
          {rawMessage}
        </div>
      ) : null}
    </div>
  );
}
