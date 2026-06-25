/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';

const FIREWORK_COUNT = 7;
const PARTICLE_COUNT = 15;

// A single firework explosion
// Fix: Use React.FC to correctly type the component and resolve the issue with the `key` prop.
const FireworkExplosion: React.FC<{ id: number }> = ({ id }) => {
  const style = {
    '--x': `${Math.random() * 90 + 5}%`, // Position from 5% to 95% of width
    '--y': `${Math.random() * 60 + 20}%`, // Position from 20% to 80% of height
    '--hue': `${Math.floor(Math.random() * 360)}`,
    '--delay': `${(id * 0.1 + Math.random() * 0.2).toFixed(2)}s`, // Stagger the fireworks
  };

  return (
    <div className="firework" style={style as React.CSSProperties}>
      {Array.from({ length: PARTICLE_COUNT }).map((_, i) => (
        <div
          key={i}
          className="particle"
          style={{ '--i': i } as React.CSSProperties}
        ></div>
      ))}
    </div>
  );
};

// Container for multiple fireworks
export default function Fireworks() {
  return (
    <div className="fireworks-container" aria-hidden="true">
      {Array.from({ length: FIREWORK_COUNT }).map((_, i) => (
        <FireworkExplosion key={i} id={i} />
      ))}
    </div>
  );
}
