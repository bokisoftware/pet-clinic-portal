let made = 0;

if (typeof URL.createObjectURL !== 'function') URL.createObjectURL = () => `blob:test-${String(++made)}`;
if (typeof URL.revokeObjectURL !== 'function') URL.revokeObjectURL = () => undefined;
