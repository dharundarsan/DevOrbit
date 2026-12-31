import React from 'react';
import { registerRootComponent } from 'expo';
import { SvgCss } from 'react-native-svg/css';

function Preview() {
  return <SvgCss width={32} height={32} xml={`<svg viewBox="0 0 32 32">
    <style>g > path.mark { fill: #6b38d4; }</style>
    <g><path class="mark" d="M0 0h32v32H0z"/></g>
  </svg>`} />;
}

registerRootComponent(Preview);
