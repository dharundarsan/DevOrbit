import MentorDesign, { MentorAnswer } from './MentorDesign';
import { ProjectsHome } from './ProjectsDesign';
import React from 'react';
import { Action, Copy, Surface, layout as s } from './native-design';
import { DesignPage } from './ui';

export function ProjectsScreen({ navigation }) {
  return <ProjectsHome navigation={navigation} />;
}

export function MentorScreen(props) { return <MentorDesign {...props} />; }

export function MentorAnswerScreen({ navigation, route }) {
  const { answer, prompt, mode } = route.params;
  return <DesignPage navigation={navigation} title="AI Mentor" contentStyle={s.page}
    dock={<Action primary onPress={() => navigation.popTo('Mentor', {
      followUp: ('Give me an example I can work through for this question: ' + prompt).slice(0, 6000),
    }, { merge: true })}>Ask a follow-up</Action>}>
    <Copy kind="label">{mode}</Copy>
    <Surface><Copy selectable>{prompt}</Copy></Surface>
    <Surface><MentorAnswer answer={answer} /></Surface>
  </DesignPage>;
}
