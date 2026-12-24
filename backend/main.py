
        SELECT * FROM inventions
        ORDER BY id DESC
        """
    ).fetchall()

    connection.close()

    return {
        "inventions": [dict(row) for row in rows]
    }


# DELETE INVENTION

@app.delete("/inventions/{invention_id}")
def delete_invention(invention_id: int):

    connection = get_connection()

    cursor = connection.execute(
        "DELETE FROM inventions WHERE id = ?",
        (invention_id,)
    )

    connection.commit()
    deleted = cursor.rowcount
    connection.close()

    if deleted == 0:
        raise HTTPException(
            status_code=404,
            detail="Invention not found."
        )

    return {
        "message": "Invention deleted successfully!"
    }

