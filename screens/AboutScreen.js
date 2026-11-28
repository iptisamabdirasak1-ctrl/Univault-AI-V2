import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function AboutScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF5FF" />

      {/* Laan ubax violet ah oo ka soo laad-laadda dhinaca midigta sare */}
      <View pointerEvents="none" style={styles.vineContainer}>
        <View style={styles.mainStem} />
        <View style={[styles.subBranch, styles.branchOne]} />
        <View style={[styles.subBranch, styles.branchTwo]} />

        {/* Ubaxyo ifaya oo gidaarka/geeska sare kasoo laadlaada */}
        <View style={[styles.flowerCluster, styles.flowerTop]}>
          <View style={[styles.petal, styles.petalLight]} />
          <View style={[styles.petal, styles.petalDeep, styles.petalOffsetA]} />
          <View style={[styles.petal, styles.petalGlow, styles.petalOffsetB]} />
          <View style={styles.flowerCenter} />
        </View>

        <View style={[styles.flowerCluster, styles.flowerMid]}>
          <View style={[styles.petal, styles.petalDeep]} />
          <View style={[styles.petal, styles.petalLight, styles.petalOffsetA]} />
          <View style={styles.flowerCenter} />
        </View>

        <View style={[styles.flowerCluster, styles.flowerLow]}>
          <View style={[styles.petal, styles.petalGlow]} />
          <View style={[styles.petal, styles.petalDeep, styles.petalOffsetB]} />
          <View style={styles.flowerCenter} />
        </View>

        {/* Caleemo yaryar oo qurxin ah */}
        <View style={[styles.leaf, styles.leafOne]} />
        <View style={[styles.leaf, styles.leafTwo]} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header Page-ka */}
        <View style={styles.headerBlock}>
          <View style={styles.badgePill}>
            <Ionicons name="sparkles" size={14} color="#6D28D9" />
            <Text style={styles.badgeText}>UniVault AI Guide</Text>
          </View>
          <Text style={styles.pageTitle}>About & How It Works</Text>
          <Text style={styles.pageSubtitle}>
            Baro waxa uu yahay app-ka, sida uu kuu caawinayo, iyo qofka dhisay.
          </Text>
        </View>

        {/* 1. Ku saabsan App-ka */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="book-outline" size={20} color="#6D28D9" />
            <Text style={styles.cardTitle}>Ku Saabsan UniVault AI</Text>
          </View>
          <Text style={styles.bodyText}>
            UniVault AI waa kaaliye waxbarasho oo loo dhisay inuu ardayda ka
            caawiyo abaabulka koorsooyinka iyo casharrada, soo saaridda
            soo-koobid cad (Summaries), iyo abuurista su'aalo iyo jawaabo (Q&A)
            si fudud oo nidaamsan.
          </Text>
        </View>

        {/* 2. Sida uu u Shaqeeyo */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="flash-outline" size={20} color="#6D28D9" />
            <Text style={styles.cardTitle}>Sida uu u Shaqeeyo</Text>
          </View>

          <View style={styles.stepItem}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNum}>1</Text>
            </View>
            <Text style={styles.stepText}>
              Samee koorso ama fur casharkaaga, ka dibna geli ama soo rar qoraalka/file-ka.
            </Text>
          </View>

          <View style={styles.stepItem}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNum}>2</Text>
            </View>
            <Text style={styles.stepText}>
              App-ku wuxuu u diraa xogta backend-ka si loo diyaariyo Q&A iyo faahfaahin kooban.
            </Text>
          </View>

          <View style={styles.stepItem}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNum}>3</Text>
            </View>
            <Text style={styles.stepText}>
              Ku celceli su'aalaha si aad ugu diyaargarowdo imtixaannada iyo dib-u-eegista.
            </Text>
          </View>
        </View>

        {/* 3. Khibraddaada & Cidda Dhistay */}
        <View style={[styles.card, styles.creatorCard]}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-circle-outline" size={22} color="#5B21B6" />
            <Text style={styles.cardTitle}>Ku Saabsan Dhisaha (Creator)</Text>
          </View>
          <Text style={styles.creatorName}>Fatima Abdirasak</Text>
          <Text style={styles.creatorRole}>
            ICT & Cybersecurity Senior • Graphic Designer
          </Text>
          <Text style={styles.bodyText}>
            Waxaan ahay ardayad dhigata sannadka afraad ee ICT-ga, Computer
            Science-ka iyo Cybersecurity-ga ee Jaamacadda Boorama, sidoo kalena
            ah naqshadeeye garaafiko (Graphic Designer) iyo horumariye
            barnaamijyo. Waxaan app-kan u dhisay si uu ardayda ugu fududeeyo
            fahamka casharrada iyo xoojinta xifdinta.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF5FF',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 36,
    paddingRight: 58, // si qoraalka iyo kaararku aysan uga qarsamin laanta ubaxa ee midigta
  },
  // Ubaxyada violet-ka ee ka soo laad-laada dhinaca midigta kore
  vineContainer: {
    position: 'absolute',
    top: 0,
    right: 6,
    width: 110,
    height: 290,
    zIndex: 1,
  },
  mainStem: {
    position: 'absolute',
    top: -10,
    right: 26,
    width: 3,
    height: 235,
    backgroundColor: '#A855F7',
    borderRadius: 2,
    opacity: 0.55,
  },
  subBranch: {
    position: 'absolute',
    width: 34,
    height: 2.5,
    backgroundColor: '#C084FC',
    borderRadius: 2,
    opacity: 0.65,
  },
  branchOne: {
    top: 78,
    right: 27,
    transform: [{ rotate: '28deg' }],
  },
  branchTwo: {
    top: 168,
    right: 27,
    transform: [{ rotate: '-24deg' }],
  },
  flowerCluster: {
    position: 'absolute',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flowerTop: {
    top: 52,
    right: 4,
  },
  flowerMid: {
    top: 128,
    right: 36,
  },
  flowerLow: {
    top: 205,
    right: 10,
  },
  petal: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  petalLight: {
    backgroundColor: '#E9D5FF',
    top: 4,
    left: 12,
  },
  petalDeep: {
    backgroundColor: '#9333EA',
  },
  petalGlow: {
    backgroundColor: '#D8B4FE',
  },
  petalOffsetA: {
    bottom: 6,
    right: 5,
  },
  petalOffsetB: {
    top: 12,
    left: 4,
  },
  flowerCenter: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FDE047',
    zIndex: 2,
  },
  leaf: {
    position: 'absolute',
    width: 18,
    height: 9,
    backgroundColor: '#C084FC',
    borderTopLeftRadius: 12,
    borderBottomRightRadius: 12,
    opacity: 0.6,
  },
  leafOne: {
    top: 105,
    right: 12,
    transform: [{ rotate: '20deg' }],
  },
  leafTwo: {
    top: 185,
    right: 14,
    transform: [{ rotate: '-30deg' }],
  },
  // Header & Cards
  headerBlock: {
    marginBottom: 18,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 5,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6D28D9',
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1B4B',
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#4C1D95',
    lineHeight: 19,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E9D5FF',
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  creatorCard: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4C1D95',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#334155',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 8,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#7E22CE',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  stepNum: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#334155',
  },
  creatorName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E1B4B',
  },
  creatorRole: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6D28D9',
    marginBottom: 8,
  },
});
