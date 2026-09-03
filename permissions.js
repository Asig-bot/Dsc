const RANKS = [
    'Moderator',
    'Administrator',
    'Community Manager',
    'Head of Management',
    'Co-Founder',
    'Founder'
];

const COMMAND_RANKS = {
    // Moderator+
    profile: 'Moderator',
    warn: 'Moderator',
    unwarn: 'Moderator',
    viewwarns: 'Moderator',
    timeout: 'Moderator',
    untimeout: 'Moderator',
    purge: 'Moderator',
    lock: 'Moderator',
    unlock: 'Moderator',

    // Administrator+
    marks: 'Administrator',
    ban: 'Administrator',
    unban: 'Administrator',
    kick: 'Administrator',

    history: 'Administrator',
    modlogs: 'Administrator',
    cases: 'Administrator',
    staffhistory: 'Administrator',
    notes: 'Administrator',
    addnote: 'Administrator',
    removenote: 'Administrator'
};

function getMemberRank(member) {
    if (!member || !member.roles) {
        return -1;
    }

    let highestRank = -1;

    for (const role of member.roles.cache.values()) {
        const rankIndex = RANKS.indexOf(role.name);

        if (rankIndex > highestRank) {
            highestRank = rankIndex;
        }
    }

    return highestRank;
}

function hasCommandPermission(member, commandName) {
    const requiredRank = COMMAND_RANKS[commandName];

    if (!requiredRank) {
        return true;
    }

    const memberRank = getMemberRank(member);
    const requiredRankIndex = RANKS.indexOf(requiredRank);

    return (
        memberRank !== -1 &&
        memberRank >= requiredRankIndex
    );
}

function canModerateTarget(moderator, target) {
    const moderatorRank = getMemberRank(moderator);
    const targetRank = getMemberRank(target);

    // Founder can do absolutely everything,
    // including acting on themselves and other Founders.
    if (moderatorRank === RANKS.indexOf('Founder')) {
        return true;
    }

    // Target is not staff.
    if (targetRank === -1) {
        return true;
    }

    // Moderator is not a recognized staff member.
    if (moderatorRank === -1) {
        return false;
    }

    // Staff can only act on staff below their own rank.
    // Same rank and higher are protected.
    return moderatorRank > targetRank;
}

function getRankName(member) {
    const rank = getMemberRank(member);

    if (rank === -1) {
        return 'Member';
    }

    return RANKS[rank];
}

module.exports = {
    RANKS,
    COMMAND_RANKS,
    getMemberRank,
    getRankName,
    hasCommandPermission,
    canModerateTarget
};