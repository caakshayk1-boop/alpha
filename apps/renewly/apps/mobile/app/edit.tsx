import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../src/data/store';
import { newItem } from '../src/data/items';
import { ItemForm } from '../src/ui/ItemForm';
import { Screen, Notice } from '../src/ui/components';
import { t } from '../src/i18n/en';

export default function Edit() {
  const { id, presetTitle, category } = useLocalSearchParams<{ id?: string; presetTitle?: string; category?: string }>(); const { state, save } = useStore();
  const [created] = useState(() => {
    const item = newItem(state.preferences);
    // Route values are untrusted text; they only seed an unsaved local draft.
    if (!id && state.mode === 'demo') {
      if (typeof presetTitle === 'string' && presetTitle.trim().length <= 200) item.title = presetTitle.trim();
      if (typeof category === 'string' && category.trim().length <= 100) item.category = category.trim() || null;
    }
    return item;
  });
  const base = id ? state.items.find(i => i.id === id) : created;
  return <Screen title={id ? t('edit') : t('add')}>{!id && presetTitle && state.mode === 'demo' && <Notice>Review this suggested item and check its source. No date has been inferred. Nothing is added until you choose Save.</Notice>}{base ? <ItemForm key={base.id} base={base} onSave={async item => { await save(item); router.replace({ pathname: '/item/[id]', params: { id: item.id } }); }} /> : <Notice>{t('notFound')}</Notice>}</Screen>;
}
