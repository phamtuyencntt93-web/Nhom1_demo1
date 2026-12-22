import { env } from '../../config/env';
import registerJson from '../../data/register.json';
import loginJson from '../../data/login.json';
import usersJson from '../../data/users.json';
import messagesJson from '../../data/messages.json';
import testcasesJson from '../../data/testcases.json';
import { UserData } from '../models/user';
import { DataGenerator } from './data-generator';
import { resolve } from './data-resolver';

type CaseMap = Record<string, Record<string, string>>;
const REGISTER = registerJson as unknown as CaseMap;
const LOGIN = loginJson as unknown as CaseMap;

export const msg = messagesJson.messages;

export function caseData(source: 'register' | 'login', id: string): Record<string, string> {
  const raw = (source === 'register' ? REGISTER : LOGIN)[id] ?? {};
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, resolve(v)]));
}

export function validUser(): { account: string; password: string } {
  return {
    account: env.validAccount ?? usersJson.validUser.account,
    password: env.validPassword ?? usersJson.validUser.password,
  };
}

export function registerData(id?: string): UserData {
  const defaults = resolveAll(REGISTER._default);
  const d = id ? caseData('register', id) : {};
  const password = d.password ?? defaults.password;
  return {
    account: d.account ?? DataGenerator.uniqueAccount(),
    password,
    confirmPassword: d.confirmPassword ?? password,
    fullName: d.fullName ?? defaults.fullName,
    email: d.email ?? DataGenerator.uniqueEmail(),
  };
}

export const newUser = (): UserData => registerData();

function resolveAll(m: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, resolve(v)]));
}

interface CaseMeta { name: string; feature: string; priority: string }
const META = testcasesJson as unknown as Record<string, CaseMeta>;

export function tc(id: string, ...extraTags: string[]): [string, { tag: string[]; annotation: { type: string; description: string }[] }] {
  const meta = META[id];
  if (!meta) throw new Error(`Test case ${id} not found in data/testcases.json`);
  const feature = id.split('_')[1].toLowerCase().replace('dangky', 'register').replace('dangnhap', 'login').replace('dangxuat', 'logout');
  const tags = [`@${feature}`, `@${meta.priority.toLowerCase()}`, ...extraTags];
  const annotation = [{ type: 'priority', description: meta.priority }];
  return [`${id} | ${meta.priority} | ${meta.name}`, { tag: tags, annotation }];
}
