import React from 'react';
import {renderToString} from 'react-dom/server';
import {Theme} from '@astryxdesign/core/theme';
import {themes,defaultThemeSlug} from './astryx-themes.js';
import App from './App.jsx';
export function render(){return renderToString(<Theme theme={themes[defaultThemeSlug]} mode="light"><App/></Theme>)}
