const RANKS = [
    'Moderators',
    'Administrator',
    'Community Manager',
    'Head of Managment',
    'Co-Founder',
    'Founder'
];

// Minimum rank required for each command
const COMMAND_RANKS = {
    profile: 'Moderators',

    timeout: 'Moderators',

    warn: 'Moderators',
    unwarn: 'Moderators',
    viewwarns: 'Moderators',

    purge: 'Moderators',

    marks: 'Administrator',
    ban: 'Administrator',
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

    // Commands not listed here are unrestricted.
    if (!requiredRank) {
        return true;
    }

    const requiredRankIndex =
        RANKS.indexOf(requiredRank);

    const userRank =
        getHighestRank(member);

    return userRank >= requiredRankIndex;
}

function getAllowedRoleNames(commandName) {
    const requiredRank = COMMAND_RANKS[commandName];

    if (!requiredRank) {
        return [];
    }

    const requiredRankIndex =
        RANKS.indexOf(requiredRank);

    return RANKS.slice(requiredRankIndex);
}

module.exports = {
    RANKS,
    COMMAND_RANKS,
    getHighestRank,
    hasCommandPermission,
    getAllowedRoleNames
};