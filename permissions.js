const RANKS = [
    'Moderators',
    'Administrator',
    'Community Manager',
    'Head of Management',
    'Co-Founder',
    'Founder'
];

const COMMAND_RANKS = {
    profile: 'Moderators',

    timeout: 'Moderators',
    untimeout: 'Moderators',

    warn: 'Moderators',
    unwarn: 'Moderators',
    viewwarns: 'Moderators',

    purge: 'Moderators',

    marks: 'Administrator',
    ban: 'Administrator',
    unban: 'Administrator',
    kick: 'Administrator'
};

function getHighestRank(member) {
    let highestRank = -1;

    for (const role of member.roles.cache.values()) {
        const rank = RANKS.indexOf(role.name);

        if (rank > highestRank) {
            highestRank = rank;
        }
    }

    return highestRank;
}

function hasCommandPermission(member, commandName) {
    const requiredRank = COMMAND_RANKS[commandName];

    if (!requiredRank) {
        return true;
    }

    const requiredRankIndex =
        RANKS.indexOf(requiredRank);

    return getHighestRank(member) >= requiredRankIndex;
}

module.exports = {
    RANKS,
    COMMAND_RANKS,
    getHighestRank,
    hasCommandPermission
};