import React from 'react';
import { router } from 'expo-router';
import { Button, Notice, Screen } from '../src/ui/components';
import { AccountCard } from '../src/ui/AccountCard';
import { t } from '../src/i18n/en';
export default function Auth() { return <Screen title="Account connection"><Notice>{t('authCaveat')}</Notice><AccountCard /><Button title="Return to notebook" onPress={() => router.replace('/')} /></Screen>; }
