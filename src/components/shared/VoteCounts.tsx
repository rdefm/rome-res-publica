// The season's votes, counted on screen one after another. An assembly's count
// is replayed unit by unit; a matter the Senate alone decides shows the support
// it weighed. Tapping skips to the result.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TouchableOpacity, Animated } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { describeAdvice, wasVoted } from '../../engine/assemblyEngine';
import { countBeats, winningLine, type CountBeat } from '../../engine/voteEngine';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import type { QuestionResult } from '../../models/vote';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

const BLOCK_PAUSE_MS = 350;
const BLOCK_COUNT_MS = 900;
const MIN_UNIT_MS = 12;
const SENATE_PAUSE_MS = 900;

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const BlockRow = React.memo(function BlockRow(
  { name, units, said }: { name: string; units: number; said: string },
) {
  // `said` is one letter per unit heard, so an unchanged row does not redraw.
  const yes = said.split('y').length - 1;
  return (
    <View style={[styles.block, said.length > 0 && styles.blockHeard]}>
      <Text style={styles.blockName}>{name}</Text>
      <View style={styles.pips}>
        {Array.from({ length: units }, (_, i) => (
          <View key={i} style={[styles.pip, said[i] === 'y' && styles.pipYes, said[i] === 'n' && styles.pipNo]} />
        ))}
      </View>
      <Text style={styles.blockScore}>{said.length > 0 ? `${yes}–${said.length - yes}` : ''}</Text>
    </View>
  );
});

function Tally({ result, beats, shown }: { result: QuestionResult; beats: CountBeat[]; shown: number }) {
  const assembly = result.assembly!;
  const { blocks } = VOTE_ASSEMBLIES[assembly];
  const line = winningLine(assembly);
  const heard = beats.slice(0, shown);
  const yes = heard.filter(b => b.yes).length;
  const no = heard.length - yes;
  // A side's bar reaches the middle mark when it has its majority.
  const width = (n: number) => `${Math.min(50, (n / line) * 50)}%` as const;

  return (
    <View>
      <View style={styles.totals}>
        <Text style={[styles.total, styles.yesText]}>{yes}</Text>
        <Text style={[styles.total, styles.noText]}>{no}</Text>
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, styles.pipYes, { left: 0, width: width(yes) }]} />
        <View style={[styles.barFill, styles.pipNo, { right: 0, width: width(no) }]} />
        <View style={styles.barLine} />
      </View>
      {blocks.map(block => {
        const step = result.count!.steps.findIndex(s => s.blockId === block.id);
        const said = heard.filter(b => b.step === step).map(b => (b.yes ? 'y' : 'n')).join('');
        return <BlockRow key={block.id} name={block.name} units={block.units} said={said} />;
      })}
    </View>
  );
}

function VoteCount({ result, onDone }: { result: QuestionResult; onDone: () => void }) {
  const { count, assembly, senate } = result;
  const beats = useMemo(() => (count ? countBeats(count) : []), [count]);
  // The Senate's decision is one beat: the pause before the seal.
  const length = count ? beats.length : 1;
  const [shown, setShown] = useState(0);
  const finished = shown >= length;

  useEffect(() => {
    if (finished) return;
    let delay = SENATE_PAUSE_MS;
    if (count) {
      const { step } = beats[shown];
      const newBlock = shown === 0 || beats[shown - 1].step !== step;
      delay = newBlock ? BLOCK_PAUSE_MS : Math.max(MIN_UNIT_MS, BLOCK_COUNT_MS / VOTE_ASSEMBLIES[assembly!].blocks[step].units);
    }
    const timer = setTimeout(() => setShown(shown + 1), delay);
    return () => clearTimeout(timer);
  }, [shown, finished, beats, count, assembly]);

  // The seal is stamped onto the page.
  const stamp = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (finished) Animated.spring(stamp, { toValue: 1, useNativeDriver: true }).start();
  }, [finished, stamp]);
  const stampStyle = {
    opacity: stamp,
    transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }],
  };

  const carried = result.outcome === 'carried';
  const skip = () => setShown(length);

  return (
    <View style={styles.wrap}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Pressable style={styles.tapArea} onPress={skip}>
          <Text style={styles.title}>{result.name}</Text>
          <Text style={styles.meta}>
            {assembly
              ? `${winningLine(assembly)} ${VOTE_ASSEMBLIES[assembly].name.toLowerCase()} decide it · ${describeAdvice(result.advice)}`
              : 'The Senate alone decides it'}
          </Text>
          {result.playerSide && <Text style={styles.meta}>Your house backed {result.playerSide}</Text>}
          {count && <Tally result={result} beats={beats} shown={shown} />}
          {senate && (
            <Text style={styles.support}>
              Support {signed(senate.support)}. It carries above {signed(senate.bar)}.
            </Text>
          )}
          <View style={styles.spacer} />
          {finished ? (
            <View>
              <Animated.Text style={[styles.seal, carried ? styles.yesText : styles.noText, stampStyle]}>
                {carried ? 'CARRIED' : 'REJECTED'}
              </Animated.Text>
              {(result.changes.length > 0 ? result.changes : ['Nothing changes']).map(line => (
                <Text key={line} style={styles.change}>{line}</Text>
              ))}
            </View>
          ) : (
            <Text style={styles.hint}>Tap to skip</Text>
          )}
        </Pressable>
      </ScrollView>
      {finished && (
        <TouchableOpacity style={styles.continueBtn} onPress={onDone}>
          <Text style={styles.continueTxt}>Continue</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function VoteCounts() {
  const results = useGameStore(s => s.voteResults);
  const finishVoteCount = useGameStore(s => s.finishVoteCount);
  const [index, setIndex] = useState(0);
  const votes = results.filter(wasVoted);
  const result = votes[index];
  if (!result) return null;

  return (
    <VoteCount
      key={result.billId}
      result={result}
      onDone={() => (index + 1 < votes.length ? setIndex(index + 1) : finishVoteCount())}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignSelf: 'stretch', paddingHorizontal: SPACING.md, alignItems: 'center' },
  scroll: { flex: 1, alignSelf: 'stretch', minHeight: 0 },
  scrollContent: { flexGrow: 1 },
  tapArea: { flexGrow: 1 },
  title: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 20, fontWeight: '700' },
  meta: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 12, marginTop: SPACING.xs },
  totals: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.sm },
  total: { fontFamily: FONTS.display, fontSize: 28, fontWeight: '700' },
  yesText: { color: COLORS.laurel },
  noText: { color: COLORS.crimson },
  bar: {
    height: 10, backgroundColor: COLORS.panelSurface, borderRadius: RADIUS.sm,
    overflow: 'hidden', marginBottom: SPACING.sm,
  },
  barFill: { position: 'absolute', top: 0, bottom: 0 },
  barLine: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, backgroundColor: COLORS.gold },
  block: { flexDirection: 'row', alignItems: 'center', opacity: 0.45, marginBottom: SPACING.xs },
  blockHeard: { opacity: 1 },
  blockName: { width: 88, color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11 },
  pips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 1 },
  pip: { width: 4, height: 8, backgroundColor: COLORS.panelSurface },
  pipYes: { backgroundColor: COLORS.laurel },
  pipNo: { backgroundColor: COLORS.crimson },
  blockScore: { width: 44, textAlign: 'right', color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11 },
  support: { color: COLORS.marble, fontFamily: FONTS.body, fontSize: 15, marginTop: SPACING.lg, textAlign: 'center' },
  spacer: { flex: 1, minHeight: SPACING.md },
  seal: { fontFamily: FONTS.display, fontSize: 32, fontWeight: '700', letterSpacing: 3, textAlign: 'center' },
  change: { color: COLORS.marble, fontFamily: FONTS.body, fontSize: 13, textAlign: 'center', marginTop: SPACING.xs },
  hint: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, textAlign: 'center' },
  continueBtn: {
    marginTop: SPACING.md,
    borderWidth: 1, borderColor: COLORS.gold, borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.xl, paddingVertical: SPACING.sm,
  },
  continueTxt: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 16, letterSpacing: 1 },
});
