// Test-only entry point. The normal Expo web export cannot authenticate native users.
import React, { useState } from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applyAction, newWorkspace } from '../../shared/model.js';
import { ThemeProvider } from '../src/theme';
import { MentorExperience } from '../src/MentorDesign';

function Preview() {
  const [state, setState] = useState(() => {
    const seed = newWorkspace();
    seed.preferences.experience = 'Intermediate';
    return seed;
  });
  const scenario = new URLSearchParams(location.search).get('access');
  const free = scenario === 'free';
  const access = { data: { pro: !free, configured: true, storageReady: true, credits: {
    total: free ? 0 : 180, remaining: free || scenario === 'empty' ? 0 : 76, resetAt: '2027-02-01T00:00:00Z',
  } } };
  const context = {
    state, user: { id: 'test' }, config: { mentor: true },
    async act(action) {
      if (action.type === 'mentor-turn' && window.failSave) throw new Error('Sync interrupted');
      const result = applyAction(state, action);
      setState(result.state);
      window.workspace = result.state;
      return result;
    },
    async api(path, { data, signal }) {
      const response = await fetch(path, { method: 'POST', body: JSON.stringify(data), signal });
      if (!response.ok) throw new Error('Mentor request timed out');
      return response.json();
    },
  };
  return <SafeAreaProvider><ThemeProvider>
    <MentorExperience context={context} access={access} navigation={{ canGoBack: () => true,
      navigate: screen => { window.destination = screen; } }} />
  </ThemeProvider></SafeAreaProvider>;
}

registerRootComponent(Preview);
