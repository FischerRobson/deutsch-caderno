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

    private Keys() {
    }

    public static String user(String userId) {
        return "USER#" + userId;
    }

    public static String scope(String userId, String scope) {
        return user(userId) + "#SCOPE#" + scope;
    }
}
