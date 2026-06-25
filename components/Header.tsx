/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { useAgent } from '../lib/state';
import { useLiveAPIContext } from '../contexts/LiveAPIContext';
import cn from 'classnames';

const Icon = ({ active }: { active: boolean }) => (
  <svg
    width="32"
    height="32"
    viewBox="-50 -50 100 100"
    xmlns="http://www.w3.org/2000/svg"
    className={cn('header-icon', { active })}
  >
    <defs>
      <radialGradient id="red-grad-kaleido">
        <stop offset="0%" stopColor="#ff4141" />
        <stop offset="100%" stopColor="#8b0000" />
      </radialGradient>
      <radialGradient id="blue-grad-kaleido">
        <stop offset="0%" stopColor="#4141ff" />
        <stop offset="100%" stopColor="#00008b" />
      </radialGradient>
      <g id="segment">
        <path
          d="M 0 0 L 48 0 A 48 48 0 0 1 41.56 24 Z"
          fill="url(#blue-grad-kaleido)"
        />
        <path
          d="M 0 0 L 24.5 12.2 A 25 25 0 0 1 20 15 Z"
          fill="url(#red-grad-kaleido)"
        />
      </g>
    </defs>
    <rect x="-50" y="-50" width="100" height="100" fill="black" />
    <g className="kaleido-segments">
      {Array.from({ length: 8 }).map((_, i) => (
        <use key={i} href="#segment" transform={`rotate(${i * 45})`} />
      ))}
    </g>
    <g className="kaleido-center">
      <circle cx="0" cy="0" r="15" fill="black" />
      <circle cx="0" cy="0" r="12" fill="url(#red-grad-kaleido)" />
      <circle cx="0" cy="0" r="7" fill="black" />
      <circle cx="0" cy="0" r="4" fill="url(#blue-grad-kaleido)" />
    </g>
  </svg>
);


export default function Header() {
  const { current } = useAgent();
  const { connected } = useLiveAPIContext();

  return (
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 20px', background: 'rgba(10, 11, 14, 0.4)', backdropFilter: 'blur(8px)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
      <div className="roomInfo">
        <div className="roomName">
          <h1 style={{ margin: 0, fontWeight: 600 }}>
            <Icon active={connected} />
            {current.name}
          </h1>
        </div>
      </div>
    </header>
  );
}