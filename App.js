import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const SHIP_WIDTH = 76;
const SHIP_HEIGHT = 110;
const SHIP_BOTTOM_OFFSET = 110;
const MOVE_STEP = 30;
const MAX_OFFSET = (SCREEN_WIDTH - SHIP_WIDTH) / 2;

const ASTEROID_SIZE = 42;
const FALL_STEP = 6;
const TICK_INTERVAL = 30;
const ASTEROID_TOP_START = 0;
const ASTEROID_BOTTOM_LIMIT = SCREEN_HEIGHT - 180;

function getRandomX() {
  return Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE);
}

function isColliding(boxA, boxB) {
  return (
    boxA.left < boxB.left + boxB.width &&
    boxA.left + boxA.width > boxB.left &&
    boxA.top < boxB.top + boxB.height &&
    boxA.top + boxA.height > boxB.top
  );
}

export default function App() {
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [shipPosition, setShipPosition] = useState(0);

  const [asteroidX, setAsteroidX] = useState(getRandomX());
  const [asteroidY, setAsteroidY] = useState(ASTEROID_TOP_START);

  const shipPositionRef = useRef(shipPosition);
  const scoreRef = useRef(score);
  const highScoreRef = useRef(highScore);

  const shipAnim = useRef(new Animated.Value(0)).current;
  const asteroidSpin = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => { shipPositionRef.current = shipPosition; }, [shipPosition]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { highScoreRef.current = highScore; }, [highScore]);

  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const savedValue = await AsyncStorage.getItem('highScore');
        if (savedValue !== null) setHighScore(parseInt(savedValue, 10));
      } catch (error) {
        console.log('Failed to load high score:', error);
      }
    };
    loadHighScore();
  }, []);

  useEffect(() => {
    Animated.timing(shipAnim, {
      toValue: shipPosition,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [shipPosition]);

  useEffect(() => {
    if (!isPlaying) return;
    asteroidSpin.setValue(0);
    const spinLoop = Animated.loop(
      Animated.timing(asteroidSpin, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    );
    spinLoop.start();
    return () => spinLoop.stop();
  }, [isPlaying]);

  const spinInterpolation = asteroidSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const animateButtonPress = () => {
    Animated.sequence([
      Animated.timing(buttonScale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.spring(buttonScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  };

  const resetGame = () => {
    setScore(0);
    setShipPosition(0);
    setAsteroidX(getRandomX());
    setAsteroidY(ASTEROID_TOP_START);
    setGameOver(false);
    setFinalScore(0);
    setIsPlaying(true);
  };

  const moveLeft = () => {
    animateButtonPress();
    setShipPosition((prev) => Math.max(prev - MOVE_STEP, -MAX_OFFSET));
  };

  const moveRight = () => {
    animateButtonPress();
    setShipPosition((prev) => Math.min(prev + MOVE_STEP, MAX_OFFSET));
  };

  useEffect(() => {
    if (!isPlaying) return;

    const gameLoop = setInterval(() => {
      setAsteroidY((prevY) => {
        const newY = prevY + FALL_STEP;

        const shipLeft = SCREEN_WIDTH / 2 - SHIP_WIDTH / 2 + shipPositionRef.current;
        const shipTop = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET - SHIP_HEIGHT;
        const asteroidBox = { left: asteroidX, top: newY, width: ASTEROID_SIZE, height: ASTEROID_SIZE };
        const shipBox = { left: shipLeft, top: shipTop, width: SHIP_WIDTH, height: SHIP_HEIGHT };

        if (isColliding(asteroidBox, shipBox)) {
          const currentFinalScore = scoreRef.current;
          setFinalScore(currentFinalScore);
          setGameOver(true);
          setIsPlaying(false);

          if (currentFinalScore > highScoreRef.current) {
            setHighScore(currentFinalScore);
            AsyncStorage.setItem('highScore', currentFinalScore.toString()).catch((e) =>
              console.log('Failed to save high score:', e)
            );
          }
          return newY;
        }

        if (newY >= ASTEROID_BOTTOM_LIMIT) {
          setAsteroidX(getRandomX());
          setScore((prev) => prev + 1);
          return ASTEROID_TOP_START;
        }

        return newY;
      });
    }, TICK_INTERVAL);

    return () => clearInterval(gameLoop);
  }, [isPlaying, asteroidX]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#0B0E23', '#1A1440', '#2D1B4E']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Text style={styles.title}>Space Escape Runner</Text>

      <View style={styles.scoreRow}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>SCORE</Text>
          <Text style={styles.scoreValue}>{score}</Text>
        </View>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>BEST</Text>
          <Text style={styles.scoreValueGold}>{highScore}</Text>
        </View>
      </View>

      <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
        <TouchableOpacity style={styles.startButton} onPress={resetGame} activeOpacity={0.85}>
          <LinearGradient
            colors={['#7B6CFF', '#5B4FE0']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.startButtonGradient}
          >
            <Text style={styles.startButtonText}>
              {isPlaying ? 'Restart Game' : gameOver ? 'Play Again' : 'Start Game'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {isPlaying && (
        <View style={[styles.asteroidWrapper, { top: asteroidY, left: asteroidX }]}>
          <Animated.View style={[styles.asteroid, { transform: [{ rotate: spinInterpolation }] }]}>
            <View style={styles.craterLarge} />
            <View style={styles.craterSmall} />
            <View style={styles.craterTiny} />
          </Animated.View>
        </View>
      )}

      <Animated.View
        style={[
          styles.spaceshipContainer,
          { transform: [{ translateX: shipAnim }] },
        ]}
      >
        <View style={styles.thrusterGlow} />
        <View style={styles.nose} />
        <LinearGradient
          colors={['#F5F7FF', '#C7CCE8']}
          style={styles.body}
        >
          <View style={styles.cockpit}>
            <View style={styles.cockpitShine} />
          </View>
          <View style={styles.finLeft} />
          <View style={styles.finRight} />
        </LinearGradient>
        <View style={styles.flameOuter} />
        <View style={styles.flameInner} />
      </Animated.View>

      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={moveLeft} activeOpacity={0.7}>
          <Text style={styles.controlButtonText}>◀</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={moveRight} activeOpacity={0.7}>
          <Text style={styles.controlButtonText}>▶</Text>
        </TouchableOpacity>
      </View>

      {gameOver && (
        <View style={styles.overlay}>
          <Text style={styles.gameOverText}>GAME OVER</Text>
          <Text style={styles.finalScoreLabel}>Final Score</Text>
          <Text style={styles.finalScoreValue}>{finalScore}</Text>
          <Text style={styles.finalScoreLabel}>Best: {highScore}</Text>
          <TouchableOpacity style={styles.startButton} onPress={resetGame} activeOpacity={0.85}>
            <LinearGradient
              colors={['#7B6CFF', '#5B4FE0']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startButtonGradient}
            >
              <Text style={styles.startButtonText}>Play Again</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 28,
    letterSpacing: 1,
    textAlign: 'center',
    textShadowColor: 'rgba(123, 108, 255, 0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  scoreRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 36,
  },
  scoreCard: {
    backgroundColor: 'rgba(26, 31, 61, 0.7)',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(123, 108, 255, 0.3)',
  },
  scoreLabel: {
    fontSize: 12,
    color: '#8A8FBF',
    letterSpacing: 2,
    marginBottom: 6,
  },
  scoreValue: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#00E5FF',
  },
  scoreValueGold: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFD166',
  },
  startButton: {
    borderRadius: 30,
    overflow: 'hidden',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
    marginBottom: 20,
  },
  startButtonGradient: {
    paddingVertical: 16,
    paddingHorizontal: 48,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  asteroidWrapper: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
  },
  asteroid: {
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    borderRadius: ASTEROID_SIZE / 2,
    backgroundColor: '#9C7B54',
    borderWidth: 2,
    borderColor: '#5C4A32',
    overflow: 'hidden',
  },
  craterLarge: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#6E5738',
    top: 6,
    left: 8,
  },
  craterSmall: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6E5738',
    bottom: 8,
    right: 7,
  },
  craterTiny: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#7A6244',
    bottom: 12,
    left: 14,
  },
  spaceshipContainer: {
    position: 'absolute',
    bottom: SHIP_BOTTOM_OFFSET,
    left: SCREEN_WIDTH / 2 - SHIP_WIDTH / 2,
    width: SHIP_WIDTH,
    alignItems: 'center',
  },
  thrusterGlow: {
    position: 'absolute',
    bottom: -10,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FF6B35',
    opacity: 0.25,
  },
  nose: {
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 28,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#DCE0F5',
  },
  body: {
    width: 40,
    height: 60,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cockpit: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#00E5FF',
    borderWidth: 2,
    borderColor: '#2A2F5D',
    overflow: 'hidden',
  },
  cockpitShine: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.7)',
    top: 2,
    left: 3,
  },
  finLeft: {
    position: 'absolute',
    bottom: 0,
    left: -18,
    width: 0,
    height: 0,
    borderTopWidth: 22,
    borderRightWidth: 18,
    borderTopColor: 'transparent',
    borderRightColor: '#7B6CFF',
  },
  finRight: {
    position: 'absolute',
    bottom: 0,
    right: -18,
    width: 0,
    height: 0,
    borderTopWidth: 22,
    borderLeftWidth: 18,
    borderTopColor: 'transparent',
    borderLeftColor: '#7B6CFF',
  },
  flameOuter: {
    width: 16,
    height: 22,
    backgroundColor: '#FF6B35',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    marginTop: -2,
  },
  flameInner: {
    width: 8,
    height: 12,
    backgroundColor: '#FFD166',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    marginTop: -18,
  },
  controls: {
    position: 'absolute',
    bottom: 30,
    flexDirection: 'row',
    gap: 20,
  },
  controlButton: {
    backgroundColor: 'rgba(26, 31, 61, 0.85)',
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(123, 108, 255, 0.4)',
  },
  controlButtonText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 35, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameOverText: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FF6B6B',
    letterSpacing: 2,
    marginBottom: 20,
  },
  finalScoreLabel: {
    fontSize: 15,
    color: '#8A8FBF',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  finalScoreValue: {
    fontSize: 52,
    fontWeight: 'bold',
    color: '#00E5FF',
    marginBottom: 12,
  },
});
