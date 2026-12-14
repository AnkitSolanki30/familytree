import { Graph, GPerson } from './graph.types';

/** The sample family from the design (used by unit tests). */
const p = (id: string, firstName: string, gender: GPerson['gender'], birthYear?: number, isLiving = true): GPerson => ({
  _id: id,
  firstName,
  lastName: 'Sharma',
  gender,
  isLiving,
  birth: birthYear ? { date: { year: birthYear } } : undefined,
});

export const F = {
  shiv: 'shiv', ramesh: 'ramesh', kamla: 'kamla', mohan: 'mohan',
  suresh: 'suresh', anita: 'anita', rekha: 'rekha', meena: 'meena', rajiv: 'rajiv', dinesh: 'dinesh', sunita: 'sunita',
  arjun: 'arjun', priya: 'priya', kavya: 'kavya', neel: 'neel', rohan: 'rohan',
  aarav: 'aarav', guru: 'guru', mitra: 'mitra', pandit: 'pandit',
};

export const sampleFamily: Graph = {
  persons: [
    p(F.shiv, 'Shiv Narayan', 'male', 1902, false),
    p(F.ramesh, 'Ramesh', 'male', 1938, false),
    p(F.kamla, 'Kamla', 'female', 1942),
    p(F.mohan, 'Mohan', 'male', 1940, false),
    p(F.suresh, 'Suresh', 'male', 1965),
    p(F.anita, 'Anita', 'female', 1969),
    p(F.rekha, 'Rekha', 'female', 1966),
    p(F.meena, 'Meena', 'female', 1968),
    p(F.rajiv, 'Rajiv', 'male', 1964),
    p(F.dinesh, 'Dinesh', 'male', 1972),
    p(F.sunita, 'Sunita', 'female', 1970),
    p(F.arjun, 'Arjun', 'male', 1992),
    p(F.priya, 'Priya', 'female', 1994),
    p(F.kavya, 'Kavya', 'female', 1996),
    p(F.neel, 'Neel', 'male', 2000),
    p(F.rohan, 'Rohan', 'male', 1994),
    p(F.aarav, 'Aarav', 'male', 2021),
    p(F.guru, 'Guru', 'male', 1950),
    { ...p(F.mitra, 'Mitra', 'male', 1991), isFamilyFriend: true },
    { ...p(F.pandit, 'Pandit', 'male', 1955), isFamilyFriend: true },
  ],
  parentChild: [
    { parent: F.shiv, child: F.ramesh, type: 'biological' },
    { parent: F.ramesh, child: F.suresh, type: 'biological' },
    { parent: F.kamla, child: F.suresh, type: 'biological' },
    { parent: F.ramesh, child: F.meena, type: 'biological' },
    { parent: F.kamla, child: F.meena, type: 'biological' },
    { parent: F.ramesh, child: F.dinesh, type: 'biological' },
    { parent: F.kamla, child: F.dinesh, type: 'biological' },
    { parent: F.mohan, child: F.anita, type: 'biological' },
    { parent: F.suresh, child: F.arjun, type: 'biological' },
    { parent: F.anita, child: F.arjun, type: 'biological' },
    { parent: F.suresh, child: F.kavya, type: 'biological' },
    { parent: F.anita, child: F.kavya, type: 'biological' },
    { parent: F.suresh, child: F.neel, type: 'biological' },
    { parent: F.rekha, child: F.neel, type: 'biological' },
    { parent: F.meena, child: F.rohan, type: 'biological' },
    { parent: F.rajiv, child: F.rohan, type: 'biological' },
    { parent: F.sunita, child: F.priya, type: 'biological' },
    { parent: F.arjun, child: F.aarav, type: 'biological' },
    { parent: F.priya, child: F.aarav, type: 'biological' },
  ],
  partnerships: [
    { partners: [F.ramesh, F.kamla], status: 'married' },
    { partners: [F.suresh, F.rekha], status: 'divorced', order: 0 },
    { partners: [F.suresh, F.anita], status: 'married', order: 1 },
    { partners: [F.meena, F.rajiv], status: 'married' },
    { partners: [F.arjun, F.priya], status: 'married' },
  ],
  friendships: [{ people: [F.arjun, F.mitra] }],
};
