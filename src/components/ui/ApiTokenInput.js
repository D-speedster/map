'use client';

import { useState } from 'react';
import { acceptManualInput } from '@/lib/manual-input';

export default function ApiTokenInput({ visible = false, value, onChange, ...props }) {
  const [editing, setEditing] = useState(false);

  return (
    <input
      {...props}
      name={props.id}
      type={visible ? 'text' : 'password'}
      autoComplete="new-password"
      spellCheck={false}
      autoCapitalize="none"
      dir="ltr"
      value={value}
      readOnly={!editing}
      onFocus={() => setEditing(true)}
      onBlur={() => setEditing(false)}
      onChange={(event) => {
        if (acceptManualInput(event.currentTarget, value)) onChange(event);
      }}
    />
  );
}
