package br.com.deutsch.store;

public final class Keys {

    public static final String PK = "pk";
    public static final String SK = "sk";
    public static final String GSI1 = "gsi1";
    public static final String GSI1_PK = "gsi1pk";
    public static final String GSI1_SK = "gsi1sk";

    public static final String ATTEMPT = "ATTEMPT#";
    public static final String TAG_STAT = "TAGSTAT#";
    public static final String MISTAKE = "MISTAKE#";
    public static final String CARD = "CARD#";
    public static final String REVIEW = "REVIEW#";
    /** The lessons the admin released for the user. */
    public static final String UNLOCKS = "UNLOCKS";

    /** Partition with one item per user ({@code sk} = sub): first and last time seen. */
    public static final String ACTIVITY = "ACTIVITY";
    /** Partition for the admin area's caches (costs). */
    public static final String ADMIN = "ADMIN";

    private Keys() {
    }

    public static String user(String userId) {
        return "USER#" + userId;
    }

    public static String scope(String userId, String scope) {
        return user(userId) + "#SCOPE#" + scope;
    }
}
