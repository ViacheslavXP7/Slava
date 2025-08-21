
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { ReactNode } from 'react'

type ModalProps = {
  children?: ReactNode
  onClose: () => void
}
export default function Modal({ children, onClose }: ModalProps) {
  return (
    <div className="modalShroud">
      <div className="modal">
        <button onClick={onClose} className="modalClose" aria-label="Закрити">
          <span className="icon" aria-hidden="true">close</span>
        </button>
        <div className="modalContent">{children}</div>
      </div>
    </div>
  )
}
