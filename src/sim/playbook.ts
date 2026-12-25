import type { Playbook } from '../types';

export const defaultPlaybook: Playbook = {
  selectedPlay: 0,
  plays: [
    { name: 'Balanced Line', aggression: 50, timing: 50, spacing: 50 },
    { name: 'Hard Push', aggression: 80, timing: 65, spacing: 35 },
    { name: 'Wide Bait', aggression: 45, timing: 40, spacing: 80 },
    { name: 'Counter Snap', aggression: 60, timing: 75, spacing: 55 },
    { name: 'Late Swarm', aggression: 70, timing: 85, spacing: 45 },
    { name: 'Safe Hold', aggression: 35, timing: 45, spacing: 65 }
  ]
};
