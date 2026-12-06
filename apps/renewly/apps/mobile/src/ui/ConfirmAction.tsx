import React from 'react';
import { Modal, View } from 'react-native';
import { Button, Card, Heading, Label, styles } from './components';
import { useTheme } from './theme';
import { t } from '../i18n/en';
export function ConfirmAction({ visible, title, body, action, onCancel, onConfirm, busy = false }: { visible: boolean; title: string; body: string; action: string; onCancel: () => void; onConfirm: () => void; busy?: boolean }) {
  const { colors } = useTheme();
  return <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}><View accessibilityViewIsModal style={{ flex: 1, backgroundColor: '#00000080', justifyContent: 'center', padding: 24 }}><View style={{ maxWidth: 500, width: '100%', alignSelf: 'center', backgroundColor: colors.surface, borderRadius: 20 }}><Card><Heading>{title}</Heading><Label>{body}</Label><View style={styles.stack}><Button title={action} variant="danger" onPress={onConfirm} disabled={busy} /><Button title={t('cancel')} variant="secondary" onPress={onCancel} disabled={busy} /></View></Card></View></View></Modal>;
}
