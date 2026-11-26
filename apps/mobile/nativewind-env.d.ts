/// <reference types="nativewind/types" />

// Lets TypeScript accept `import './global.css'` (Metro + NativeWind handle the real work)
declare module '*.css';
