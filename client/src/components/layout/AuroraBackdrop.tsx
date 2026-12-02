import React from 'react';

/**
 * Full-viewport fixed cool slate & deep-navy aurora backdrop (Light Mode)
 * and midnight abyss sapphire backdrop (Dark Mode).
 */
export const AuroraBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="aurora-backdrop fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
    >
      {/* Base cool slate / midnight navy wash */}
      <div className="aurora-base absolute inset-0" />

      {/* Layered dark-blue / sapphire radial depth */}
      <div className="aurora-radials absolute inset-0" />

      {/* Soft oceanic deep-blue atmospheric bloom */}
      <div className="aurora-bloom absolute -inset-24" />
    </div>
  );
};
