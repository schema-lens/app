import { Challenge } from 'altcha/lib';

export interface CaptchaChallenge {
  challenge: Challenge;
  serverTime: number;
}
