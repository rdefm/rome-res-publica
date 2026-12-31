// v2 revisions 12 — the full-screen event card: tap selects, the confirm button
// commits, and placeholder art gives way to the themed panel.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import React from 'react';
import { TouchableOpacity, Text } from 'react-native';
import { useGameStore } from '../src/state/gameStore';
import { getEventPackage } from '../src/engine/eventEngine';
import { viewCard } from '../src/engine/cardRunner';
import PackageCard from '../src/components/shared/PackageCard';
import { eventArt, PLACEHOLDER_IMAGE } from '../src/utils/eventArt';

// react-test-renderer ships no types.
interface Node {
  props: { testID?: string; disabled?: boolean; onPress: () => void; children?: React.ReactNode };
  findAllByType: (type: React.ElementType) => Node[];
}
const { act, create } = require('react-test-renderer') as {
  act: (run: () => void) => void;
  create: (element: React.ReactElement) => { root: Node };
};

const pkg = getEventPackage('pkg-tenants-seed-corn')!;
const instance = { defId: pkg.id, firedAtTurn: 1, targetCharacterId: '' };

const textOf = (node: Node) =>
  node.findAllByType(Text).map(t => [t.props.children].flat().join('')).join(' ');

describe('event card', () => {
  it('selects on tap and commits only on confirm', () => {
    useGameStore.getState().startGame();
    const choice = viewCard(pkg, undefined, useGameStore.getState())!.choices.find(c => !c.locked)!;
    const onChoiceMade = jest.fn();
    let tree!: ReturnType<typeof create>;
    act(() => { tree = create(<PackageCard pkg={pkg} instance={instance} onChoiceMade={onChoiceMade} />); });
    const confirm = () => tree.root.findAllByType(TouchableOpacity).find(n => n.props.testID === 'event-confirm')!;

    expect(confirm().props.disabled).toBe(true);
    const button = tree.root.findAllByType(TouchableOpacity).find(n => textOf(n).includes(choice.label))!;
    act(() => { button.props.onPress(); });
    expect(onChoiceMade).not.toHaveBeenCalled();
    expect(confirm().props.disabled).toBe(false);

    act(() => { confirm().props.onPress(); });
    // A choice with result text is read before it is applied.
    if (!onChoiceMade.mock.calls.length) act(() => { confirm().props.onPress(); });
    expect(onChoiceMade).toHaveBeenCalledWith(choice.id, undefined);
  });

  it('treats the placeholder and missing art as no art', () => {
    expect(eventArt(PLACEHOLDER_IMAGE)).toBeUndefined();
    expect(eventArt('creditor-at-the-door')).toBeUndefined();
    expect(eventArt('marius-plumber')).toBeDefined();
  });
});
