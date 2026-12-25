import React from 'react';
import { Redirect } from 'expo-router';
import { standaloneProfile } from '../src/standalone-profile';

// Inlined at build time: the standalone QA restaurant simulation and role switcher are excluded from every other bundle.
const SimModule: typeof import('../src/sim-app') | null =
  process.env.EXPO_PUBLIC_STANDALONE_QA === '1' ? require('../src/sim-app') : null;

export default function Qa() {
  if (!standaloneProfile() || !SimModule) {
    return <Redirect href="/" />;
  }
  const App = SimModule.StandaloneSimApp;
  return <App />;
}
